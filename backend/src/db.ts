import sqlite3 from 'sqlite3';
import path from 'path';

const dbPath = path.resolve(__dirname, '../database.sqlite');
export const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    
    // Initialize schema
    db.serialize(() => {
      db.run(`PRAGMA foreign_keys = ON`);
      
      // Roles (Countries)
      db.run(`CREATE TABLE IF NOT EXISTS roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        is_facilitator BOOLEAN DEFAULT 0,
        background TEXT,
        theme TEXT DEFAULT 'default'
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role_id INTEGER NOT NULL,
        character_name TEXT,
        philosophy TEXT,
        personality_scores TEXT DEFAULT '{}',
        FOREIGN KEY(role_id) REFERENCES roles(id)
      )`);

      // Invite Codes
      db.run(`CREATE TABLE IF NOT EXISTS invite_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        role_id INTEGER NOT NULL,
        used_by_user_id INTEGER,
        FOREIGN KEY(role_id) REFERENCES roles(id),
        FOREIGN KEY(used_by_user_id) REFERENCES users(id)
      )`);

      // Messages
      db.run(`CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id INTEGER NOT NULL,
        receiver_id INTEGER, -- NULL means public message
        content TEXT NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_inject BOOLEAN DEFAULT 0,
        FOREIGN KEY(sender_id) REFERENCES roles(id),
        FOREIGN KEY(receiver_id) REFERENCES roles(id)
      )`);

      // Conferences
      db.run(`CREATE TABLE IF NOT EXISTS conferences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT
      )`);

      // Conference Messages
      db.run(`CREATE TABLE IF NOT EXISTS conference_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conference_id INTEGER NOT NULL,
        sender_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(conference_id) REFERENCES conferences(id),
        FOREIGN KEY(sender_id) REFERENCES roles(id)
      )`);

      // Proposals
      db.run(`CREATE TABLE IF NOT EXISTS proposals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        sponsor_id INTEGER NOT NULL,
        status TEXT DEFAULT 'draft',
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(sponsor_id) REFERENCES roles(id)
      )`);

      // Proposal Votes
      db.run(`CREATE TABLE IF NOT EXISTS proposal_votes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proposal_id INTEGER NOT NULL,
        role_id INTEGER NOT NULL,
        vote TEXT NOT NULL,
        FOREIGN KEY(proposal_id) REFERENCES proposals(id),
        FOREIGN KEY(role_id) REFERENCES roles(id),
        UNIQUE(proposal_id, role_id)
      )`);

      // Plugins & Plugin State
      db.run(`CREATE TABLE IF NOT EXISTS plugins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        filename TEXT UNIQUE NOT NULL,
        enabled BOOLEAN DEFAULT 1,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS plugin_state (
        plugin_name TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (plugin_name, key)
      )`);

      // Actions Definition
      db.run(`CREATE TABLE IF NOT EXISTS actions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        required_scores TEXT, -- JSON condition e.g. {"aggression": {"min": 50}}
        score_deltas TEXT NOT NULL, -- JSON e.g. {"aggression": 10, "diplomacy": -5}
        requires_target BOOLEAN DEFAULT 0
      )`);

      // User Actions Log
      db.run(`CREATE TABLE IF NOT EXISTS user_actions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        action_id INTEGER NOT NULL,
        target_role_id INTEGER,
        is_public BOOLEAN DEFAULT 1,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id),
        FOREIGN KEY(action_id) REFERENCES actions(id),
        FOREIGN KEY(target_role_id) REFERENCES roles(id)
      )`);

      // Scenario Table
      db.run(`CREATE TABLE IF NOT EXISTS scenarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL,
        last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Insert default roles if empty
      db.get('SELECT count(*) as count FROM roles', (err, row: any) => {
        if (row.count === 0) {
          const defaultRoles = [
            { name: 'Simcon (Facilitator)', isFacilitator: 1, bg: 'You are the game master.' },
            { name: 'USA', isFacilitator: 0, bg: 'North America: Superpower.' },
            { name: 'Canada', isFacilitator: 0, bg: 'North America: Major trade partner.' },
            { name: 'UK', isFacilitator: 0, bg: 'Europe: Global financial hub.' },
            { name: 'France', isFacilitator: 0, bg: 'Europe: Major EU power.' },
            { name: 'Germany', isFacilitator: 0, bg: 'Europe: Industrial powerhouse.' },
            { name: 'Saudi Arabia', isFacilitator: 0, bg: 'Middle East: Oil exporter.' },
            { name: 'Israel', isFacilitator: 0, bg: 'Middle East: Tech and military.' },
            { name: 'Iran', isFacilitator: 0, bg: 'Middle East: Regional power.' },
            { name: 'Indonesia', isFacilitator: 0, bg: 'SE Asia: Emerging economy.' },
            { name: 'Vietnam', isFacilitator: 0, bg: 'SE Asia: Manufacturing hub.' }
          ];

          defaultRoles.forEach(r => {
            db.run(`INSERT INTO roles (name, is_facilitator, background) VALUES (?, ?, ?)`, [r.name, r.isFacilitator, r.bg], function(err) {
              // Create default admin user for Simcon
              if (r.isFacilitator && !err) {
                db.run(`INSERT INTO users (username, password, role_id, character_name, philosophy, personality_scores) 
                        VALUES ('admin', 'admin123', ?, 'System Administrator', 'Neutral', '{}')`, [this.lastID]);
              }
            });
          });
        }
      });

      // Insert default actions
      db.get('SELECT count(*) as count FROM actions', (err, row: any) => {
        if (row.count === 0) {
          // Multi-axis scores
          const actions = [
            ['Send Humanitarian Aid to', 'Provide aid to improve relations', '{"diplomacy": {"min": 0}}', '{"diplomacy": 5, "aggression": -2}', 1],
            ['Propose Bilateral Trade Agreement with', 'Boost economy and ties', '{"economy": {"min": 0}}', '{"economy": 5, "diplomacy": 2}', 1],
            ['Condemn the actions of', 'Publicly denounce another country', '{}', '{"aggression": 5, "diplomacy": -5}', 1],
            ['Impose Economic Sanctions on', 'Restrict trade', '{"aggression": {"min": 20}}', '{"aggression": 10, "economy": -5}', 1],
            ['Increase Domestic Military Spending', 'Prepare for conflict', '{}', '{"aggression": 15, "economy": -10}', 0],
            ['Declare War on', 'Initiate armed conflict', '{"aggression": {"min": 70}}', '{"aggression": 30, "diplomacy": -50}', 1]
          ];
          actions.forEach(a => {
            db.run(`INSERT INTO actions (name, description, required_scores, score_deltas, requires_target) VALUES (?, ?, ?, ?, ?)`, a);
          });
        }
      });
      
      // Insert default conference if empty
      db.get('SELECT count(*) as count FROM conferences', (err, row: any) => {
        if (row.count === 0) {
          db.run(`INSERT INTO conferences (name, description) VALUES ('Global Security Summit', 'Main conference room for all delegates.')`);
        }
      });

      // Insert default draft proposals if empty
      db.get('SELECT count(*) as count FROM proposals', (err, row: any) => {
        if (row.count === 0) {
          // Sponsor ID 2 is USA
          db.run(`INSERT INTO proposals (title, content, sponsor_id, status) VALUES ('Global Climate Initiative', 'All nations agree to reduce carbon emissions by 20% over the next 10 years.', 2, 'active')`);
          db.run(`INSERT INTO proposals (title, content, sponsor_id, status) VALUES ('International Trade Deregulation', 'Reduce tariffs on all technology goods by 15% across member nations.', 2, 'draft')`);
          db.run(`INSERT INTO proposals (title, content, sponsor_id, status) VALUES ('Joint Military Task Force', 'Establish a coalition force to patrol international trade routes.', 2, 'draft')`);
        }
      });
    });
  }
});
