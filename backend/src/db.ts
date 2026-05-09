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
      // Roles
      db.run(`CREATE TABLE IF NOT EXISTS roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        is_facilitator BOOLEAN DEFAULT 0,
        background TEXT,
        theme TEXT DEFAULT 'default'
      )`);

      // Users
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        role_id INTEGER,
        FOREIGN KEY(role_id) REFERENCES roles(id)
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
        status TEXT DEFAULT 'draft', -- draft, active, passed, failed
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(sponsor_id) REFERENCES roles(id)
      )`);

      // Proposal Votes
      db.run(`CREATE TABLE IF NOT EXISTS proposal_votes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proposal_id INTEGER NOT NULL,
        role_id INTEGER NOT NULL,
        vote TEXT NOT NULL, -- yes, no, abstain
        FOREIGN KEY(proposal_id) REFERENCES proposals(id),
        FOREIGN KEY(role_id) REFERENCES roles(id),
        UNIQUE(proposal_id, role_id)
      )`);

      // Plugins
      db.run(`CREATE TABLE IF NOT EXISTS plugins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        filename TEXT UNIQUE NOT NULL,
        enabled BOOLEAN DEFAULT 1,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Plugin State (Key-Value store for plugins)
      db.run(`CREATE TABLE IF NOT EXISTS plugin_state (
        plugin_name TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (plugin_name, key)
      )`);
      
      // Insert default roles if empty
      db.get('SELECT count(*) as count FROM roles', (err, row: any) => {
        if (row.count === 0) {
          db.run(`INSERT INTO roles (name, is_facilitator, background) VALUES ('Simcon (Facilitator)', 1, 'You are the game master.')`);
          db.run(`INSERT INTO roles (name, is_facilitator, background) VALUES ('USA', 0, 'You represent the United States of America.')`);
          db.run(`INSERT INTO roles (name, is_facilitator, background) VALUES ('China', 0, 'You represent the People''s Republic of China.')`);
          db.run(`INSERT INTO roles (name, is_facilitator, background) VALUES ('European Union', 0, 'You represent the European Union.')`);
        }
      });
      
      // Insert default conference if empty
      db.get('SELECT count(*) as count FROM conferences', (err, row: any) => {
        if (row.count === 0) {
          db.run(`INSERT INTO conferences (name, description) VALUES ('Global Security Summit', 'Main conference room for all delegates.')`);
        }
      });
    });
  }
});
