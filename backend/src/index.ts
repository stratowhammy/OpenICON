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
  db.all('SELECT * FROM roles', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get a specific role
app.get('/api/roles/:id', (req, res) => {
  db.get('SELECT * FROM roles WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row);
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
