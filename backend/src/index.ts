import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from './db';
import { pluginManager } from './pluginManager';
import { BackupManager } from './backupManager';
import { generateCharacterOptions, rewriteResponseAndScore, generateProposalResponses, createScenario, updateScenario } from './llm';

const app = express();
app.use(cors());
app.use(express.json());

// Setup multer for plugin uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../plugins/'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // For dev, allow all
    methods: ['GET', 'POST']
  }
});

// --- REST API ROUTES ---

// Get all roles
app.get('/api/roles', (req, res) => {
  db.all('SELECT * FROM roles', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// --- AUTH & REGISTRATION ---

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get(`SELECT u.*, r.name as role_name, r.is_facilitator, r.theme 
          FROM users u 
          JOIN roles r ON u.role_id = r.id 
          WHERE u.username = ? AND u.password = ?`, [username, password], (err, row: any) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({
      id: row.id,
      username: row.username,
      character_name: row.character_name,
      philosophy: row.philosophy,
      personality_scores: JSON.parse(row.personality_scores),
      role: {
        id: row.role_id,
        name: row.role_name,
        is_facilitator: row.is_facilitator,
        theme: row.theme
      }
    });
  });
});

app.post('/api/invite-codes', (req, res) => {
  // Need facilitator check ideally, but skipping for simplicity
  const { role_id } = req.body;
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  db.run('INSERT INTO invite_codes (code, role_id) VALUES (?, ?)', [code, role_id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, code });
  });
});

app.get('/api/invite-codes', (req, res) => {
  db.all(`SELECT i.*, r.name as role_name FROM invite_codes i JOIN roles r ON i.role_id = r.id`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/register/characters', async (req, res) => {
  const { code } = req.query;
  db.get('SELECT r.name, r.id FROM invite_codes i JOIN roles r ON i.role_id = r.id WHERE i.code = ? AND i.used_by_user_id IS NULL', [code], async (err, row: any) => {
    if (err || !row) return res.status(400).json({ error: 'Invalid or used invite code.' });
    
    try {
      const options = await generateCharacterOptions(row.name);
      res.json({ role_id: row.id, role_name: row.name, characters: options });
    } catch (llmErr: any) {
      res.status(500).json({ error: llmErr.message });
    }
  });
});

app.post('/api/register', (req, res) => {
  const { code, username, password, character_name, philosophy, personality_scores } = req.body;
  
  db.get('SELECT id, role_id FROM invite_codes WHERE code = ? AND used_by_user_id IS NULL', [code], (err, invite: any) => {
    if (err || !invite) return res.status(400).json({ error: 'Invalid or used invite code.' });

    db.run(`INSERT INTO users (username, password, role_id, character_name, philosophy, personality_scores) 
            VALUES (?, ?, ?, ?, ?, ?)`, 
      [username, password, invite.role_id, character_name, philosophy, JSON.stringify(personality_scores)], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        const newUserId = this.lastID;
        
        db.run('UPDATE invite_codes SET used_by_user_id = ? WHERE id = ?', [newUserId, invite.id]);
        res.json({ success: true, user_id: newUserId });
    });
  });
});

// Update theme for a role
app.put('/api/roles/:id/theme', (req, res) => {
  const { theme } = req.body;
  db.run('UPDATE roles SET theme = ? WHERE id = ?', [theme, req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, theme });
  });
});

// --- ACTIONS ---

app.get('/api/actions', (req, res) => {
  db.all('SELECT * FROM actions', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/user-actions', (req, res) => {
  db.all(`
    SELECT ua.*, a.name as action_name, u.character_name, r.name as role_name, tr.name as target_name 
    FROM user_actions ua
    JOIN actions a ON ua.action_id = a.id
    JOIN users u ON ua.user_id = u.id
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN roles tr ON ua.target_role_id = tr.id
    ORDER BY ua.timestamp DESC
  `, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/actions/:id/execute', (req, res) => {
  const actionId = req.params.id;
  const { userId, targetRoleId, isPublic } = req.body;

  db.get('SELECT * FROM actions WHERE id = ?', [actionId], (err, action: any) => {
    if (err || !action) return res.status(400).json({ error: 'Invalid action.' });

    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user: any) => {
      if (err || !user) return res.status(400).json({ error: 'Invalid user.' });

      let currentScores = {};
      try {
        currentScores = JSON.parse(user.personality_scores || '{}');
      } catch (e) {}

      // Calculate new scores
      let deltas = {};
      try { deltas = JSON.parse(action.score_deltas || '{}'); } catch (e) {}
      
      const newScores: any = { ...currentScores };
      for (const [axis, delta] of Object.entries(deltas)) {
        newScores[axis] = (newScores[axis] || 0) + (delta as number);
        // Clamp between 0 and 100
        if (newScores[axis] > 100) newScores[axis] = 100;
        if (newScores[axis] < 0) newScores[axis] = 0;
      }

      // Log the action
      db.run('INSERT INTO user_actions (user_id, action_id, target_role_id, is_public) VALUES (?, ?, ?, ?)', 
        [userId, actionId, targetRoleId, isPublic ? 1 : 0], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        
        // Update user scores
        db.run('UPDATE users SET personality_scores = ? WHERE id = ?', [JSON.stringify(newScores), userId], (err) => {
          if (err) return res.status(500).json({ error: err.message });

          // Broadcast to NSA (and maybe news ticker if public)
          db.get('SELECT name FROM roles WHERE id = ?', [user.role_id], (err, sourceRole: any) => {
            const msgContent = `${sourceRole?.name} took action: ${action.name} (Public: ${isPublic})`;
            // Inject as a message for NSA to intercept
            db.run('INSERT INTO messages (sender_id, receiver_id, content, is_inject) VALUES (?, NULL, ?, 1)', 
              [user.role_id, msgContent]);
              
            io.emit('new_message', { sender_id: user.role_id, content: msgContent });
            res.json({ success: true, newScores });
          });
        });
      });
    });
  });
});

// --- SCENARIO ---

app.get('/api/scenario', (req, res) => {
  db.get('SELECT * FROM scenarios ORDER BY id DESC LIMIT 1', [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row || { content: '' });
  });
});

app.post('/api/scenario/generate', async (req, res) => {
  console.log('Generating scenario...');
  db.all('SELECT r.name as country, u.character_name, u.philosophy, u.personality_scores as scores FROM roles r LEFT JOIN users u ON u.role_id = r.id WHERE r.is_facilitator = 0', [], async (err, rows: any) => {
    if (err) {
      console.error('DB Error fetching participants:', err);
      return res.status(500).json({ error: err.message });
    }
    
    // Filter to only those with users joined, or fallback to all countries if nobody joined yet
    let participants = rows.filter((r: any) => r.character_name);
    
    if (participants.length === 0) {
      // Fallback: Just use the countries without leader info so the admin can generate a base scenario
      participants = rows.map((r: any) => ({
        country: r.country,
        character_name: 'Unknown Leader',
        philosophy: 'Unknown',
        scores: '{}'
      }));
    }

    try {
      const scenario = await createScenario(participants);
      db.run('INSERT INTO scenarios (content) VALUES (?)', [scenario], function(err) {
        if (err) {
          console.error('DB Error inserting scenario:', err);
          return res.status(500).json({ error: err.message });
        }
        res.json({ id: this.lastID, content: scenario });
      });
    } catch (llmErr: any) {
      console.error('LLM Error:', llmErr);
      res.status(500).json({ error: llmErr.message });
    }
  });
});

app.post('/api/scenario/update', async (req, res) => {
  db.get('SELECT * FROM scenarios ORDER BY id DESC LIMIT 1', [], async (err, current: any) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!current) return res.status(400).json({ error: 'No scenario to update.' });

    db.all(`
      SELECT ua.*, a.name as action_name, r.name as role_name, tr.name as target_name 
      FROM user_actions ua
      JOIN actions a ON ua.action_id = a.id
      JOIN users u ON ua.user_id = u.id
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN roles tr ON ua.target_role_id = tr.id
      WHERE ua.timestamp > ?
    `, [current.last_updated], async (err, actions: any) => {
      if (err) return res.status(500).json({ error: err.message });

      db.all('SELECT DISTINCT r.name FROM roles r JOIN users u ON u.role_id = r.id WHERE r.is_facilitator = 0', [], async (err, cRows: any) => {
        const countries = cRows.map((r: any) => r.name);
        
        try {
          const updated = await updateScenario(current.content, actions, countries);
          db.run('INSERT INTO scenarios (content) VALUES (?)', [updated], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, content: updated });
          });
        } catch (llmErr: any) {
          res.status(500).json({ error: llmErr.message });
        }
      });
    });
  });
});

app.put('/api/scenario', (req, res) => {
  const { content } = req.body;
  db.run('INSERT INTO scenarios (content) VALUES (?)', [content], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, content });
  });
});

// --- PLUGIN API ROUTES ---

app.get('/api/plugins', (req, res) => {
  db.all('SELECT * FROM plugins', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/plugins', upload.single('plugin'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const { name, description } = req.body;
  const filename = req.file.filename;
  const filePath = path.join(__dirname, '../plugins', filename);

  // VALIDATION: Attempt to require the file in a sandbox/try-catch
  try {
    const pluginModule = require(filePath);
    if (!pluginModule) throw new Error("Plugin exports nothing.");
  } catch (err: any) {
    // If it fails validation, delete it immediately and reject
    fs.unlinkSync(filePath);
    return res.status(400).json({ error: `Plugin Validation Failed: ${err.message}` });
  }

  db.run('INSERT INTO plugins (name, description, filename) VALUES (?, ?, ?)', [name, description, filename], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    pluginManager.loadPlugins(); // Reload plugins immediately
    res.json({ success: true, id: this.lastID });
  });
});

app.put('/api/plugins/:id/toggle', (req, res) => {
  const { enabled } = req.body;
  
  db.get('SELECT name FROM plugins WHERE id = ?', [req.params.id], async (err, plugin: any) => {
    if (err || !plugin) return res.status(404).json({ error: 'Plugin not found' });

    // SNAPSHOT: Before enabling a plugin, create a physical database backup
    if (enabled) {
      try {
        await BackupManager.createSnapshot(plugin.name);
      } catch (backupErr: any) {
        return res.status(500).json({ error: `Failed to create backup: ${backupErr.message}` });
      }
    }

    db.run('UPDATE plugins SET enabled = ? WHERE id = ?', [enabled ? 1 : 0, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      pluginManager.loadPlugins();
      res.json({ success: true });
    });
  });
});

app.delete('/api/plugins/:id', (req, res) => {
  db.get('SELECT filename FROM plugins WHERE id = ?', [req.params.id], (err, row: any) => {
    if (err || !row) return res.status(500).json({ error: 'Plugin not found' });
    
    fs.unlink(path.join(__dirname, '../plugins', row.filename), (unlinkErr) => {
      // Ignore unlink errors in case file is already gone
      db.run('DELETE FROM plugins WHERE id = ?', [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        pluginManager.loadPlugins();
        res.json({ success: true });
      });
    });
  });
});

// --- BACKUP & ROLLBACK API ROUTES ---

app.get('/api/backups', (req, res) => {
  const backups = BackupManager.getBackups();
  res.json(backups);
});

app.post('/api/backups/:filename/restore', async (req, res) => {
  try {
    await BackupManager.restoreSnapshot(req.params.filename);
    res.json({ success: true, message: 'Database restored. Server is restarting.' });
    
    // Crash the process intentionally so Nodemon / PM2 restarts the server with the restored database
    setTimeout(() => {
      process.exit(1);
    }, 500);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get ALL messages for NSA oversight
app.get('/api/messages/all', (req, res) => {
  db.all(`
    SELECT m.*, 
           sender.name as sender_name, 
           receiver.name as receiver_name 
    FROM messages m
    JOIN roles sender ON m.sender_id = sender.id
    LEFT JOIN roles receiver ON m.receiver_id = receiver.id
    ORDER BY m.timestamp DESC
  `, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get messages for a role (inbox/outbox, or all if facilitator)
app.get('/api/messages/:roleId', (req, res) => {
  const roleId = req.params.roleId;
  
  // Check if role is facilitator
  db.get('SELECT is_facilitator FROM roles WHERE id = ?', [roleId], (err, role: any) => {
    if (err) return res.status(500).json({ error: err.message });
    
    let query = '';
    let params: any[] = [];
    
    if (role && role.is_facilitator) {
      // Facilitator sees everything
      query = `
        SELECT m.*, sender.name as sender_name, receiver.name as receiver_name 
        FROM messages m
        JOIN roles sender ON m.sender_id = sender.id
        LEFT JOIN roles receiver ON m.receiver_id = receiver.id
        ORDER BY m.timestamp DESC
      `;
    } else {
      // Participant sees only their messages
      query = `
        SELECT m.*, sender.name as sender_name, receiver.name as receiver_name 
        FROM messages m
        JOIN roles sender ON m.sender_id = sender.id
        LEFT JOIN roles receiver ON m.receiver_id = receiver.id
        WHERE m.receiver_id = ? OR m.sender_id = ? OR m.receiver_id IS NULL
        ORDER BY m.timestamp DESC
      `;
      params = [roleId, roleId];
    }
    
    db.all(query, params, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  });
});

// Get conferences
app.get('/api/conferences', (req, res) => {
  db.all('SELECT * FROM conferences', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get conference messages
app.get('/api/conferences/:id/messages', (req, res) => {
  const query = `
    SELECT m.*, r.name as sender_name 
    FROM conference_messages m
    JOIN roles r ON m.sender_id = r.id
    WHERE m.conference_id = ?
    ORDER BY m.timestamp ASC
  `;
  db.all(query, [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get proposals
app.get('/api/proposals', (req, res) => {
  const query = `
    SELECT p.*, r.name as sponsor_name 
    FROM proposals p
    JOIN roles r ON p.sponsor_id = r.id
    ORDER BY p.timestamp DESC
  `;
  db.all(query, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    // Also fetch votes for these proposals
    db.all('SELECT * FROM proposal_votes', (err, votes) => {
      if (err) return res.status(500).json({ error: err.message });
      
      const proposalsWithVotes = rows.map((p: any) => ({
        ...p,
        votes: votes.filter((v: any) => v.proposal_id === p.id)
      }));
      res.json(proposalsWithVotes);
    });
  });
});

// --- WEBSOCKETS (Socket.IO) ---
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Join a specific role room to receive private messages
  socket.on('join_role', (roleId) => {
    socket.join(`role_${roleId}`);
    console.log(`Socket ${socket.id} joined role_${roleId}`);
  });

  // Join a conference room
  socket.on('join_conference', (conferenceId) => {
    socket.join(`conf_${conferenceId}`);
  });

  // Handle private/public messages
  socket.on('send_message', (data) => {
    const { sender_id, receiver_id, content, is_inject } = data;
    const stmt = db.prepare('INSERT INTO messages (sender_id, receiver_id, content, is_inject) VALUES (?, ?, ?, ?)');
    stmt.run([sender_id, receiver_id || null, content, is_inject ? 1 : 0], function(err) {
      if (err) return console.error(err);
      
      const messageId = this.lastID;
      db.get(`
        SELECT m.*, sender.name as sender_name, receiver.name as receiver_name 
        FROM messages m
        JOIN roles sender ON m.sender_id = sender.id
        LEFT JOIN roles receiver ON m.receiver_id = receiver.id
        WHERE m.id = ?
      `, [messageId], (err, row) => {
        if (err) return console.error(err);
        
        // Broadcast
        if (is_inject || !receiver_id) {
          io.emit('new_message', row); // Public broadcast
        } else {
          io.to(`role_${receiver_id}`).emit('new_message', row); // Private to receiver
          io.to(`role_${sender_id}`).emit('new_message', row); // Private to sender
          
          // Also broadcast to all facilitators
          db.all('SELECT id FROM roles WHERE is_facilitator = 1', (err, facilitators) => {
            if (!err) {
              facilitators.forEach((f: any) => {
                if (f.id !== sender_id && f.id !== receiver_id) {
                  io.to(`role_${f.id}`).emit('new_message', row);
                }
              });
            }
          });
        }
        
        // Pass message to plugin manager
        pluginManager.emit('message', row, io);
      });
    });
    stmt.finalize();
  });

  // Handle conference messages
  socket.on('send_conference_message', (data) => {
    const { conference_id, sender_id, content } = data;
    const stmt = db.prepare('INSERT INTO conference_messages (conference_id, sender_id, content) VALUES (?, ?, ?)');
    stmt.run([conference_id, sender_id, content], function(err) {
      if (err) return console.error(err);
      
      const messageId = this.lastID;
      db.get(`
        SELECT m.*, r.name as sender_name 
        FROM conference_messages m
        JOIN roles r ON m.sender_id = r.id
        WHERE m.id = ?
      `, [messageId], (err, row) => {
        if (err) return console.error(err);
        io.to(`conf_${conference_id}`).emit('new_conference_message', row);
      });
    });
    stmt.finalize();
  });

  // Create Proposal
  socket.on('create_proposal', (data) => {
    const { title, content, sponsor_id } = data;
    const stmt = db.prepare("INSERT INTO proposals (title, content, sponsor_id, status) VALUES (?, ?, ?, 'active')");
    stmt.run([title, content, sponsor_id], function(err) {
      if (err) return console.error(err);
      io.emit('proposals_updated');
    });
    stmt.finalize();
  });

  // Vote on Proposal
  socket.on('vote_proposal', (data) => {
    const { proposal_id, role_id, vote } = data;
    const stmt = db.prepare("INSERT OR REPLACE INTO proposal_votes (proposal_id, role_id, vote) VALUES (?, ?, ?)");
    stmt.run([proposal_id, role_id, vote], function(err) {
      if (err) return console.error(err);
      io.emit('proposals_updated');
    });
    stmt.finalize();
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3002;
server.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
  // Initial plugin load
  setTimeout(() => pluginManager.loadPlugins(), 1000); // Wait for db to connect
});
