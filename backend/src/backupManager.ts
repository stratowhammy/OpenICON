import fs from 'fs';
import path from 'path';

const DB_PATH = path.resolve(__dirname, '../database.sqlite');
const BACKUPS_DIR = path.resolve(__dirname, '../backups');

export class BackupManager {
  
  // Creates a snapshot of the current database
  static async createSnapshot(pluginName: string): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!fs.existsSync(DB_PATH)) {
        return reject(new Error('Database file does not exist.'));
      }
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const safeName = pluginName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const backupFilename = `database.pre-${safeName}.${timestamp}.sqlite`;
      const backupPath = path.join(BACKUPS_DIR, backupFilename);

      fs.copyFile(DB_PATH, backupPath, (err) => {
        if (err) return reject(err);
        resolve(backupFilename);
      });
    });
  }

  // Gets a list of all available backups
  static getBackups(): string[] {
    if (!fs.existsSync(BACKUPS_DIR)) return [];
    return fs.readdirSync(BACKUPS_DIR)
      .filter(file => file.endsWith('.sqlite'))
      .sort((a, b) => b.localeCompare(a)); // Newest first
  }

  // Restores a specific backup. NOTE: Requires the server to exit so PM2/Nodemon restarts it with the new DB.
  static async restoreSnapshot(filename: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const backupPath = path.join(BACKUPS_DIR, filename);
      if (!fs.existsSync(backupPath)) {
        return reject(new Error('Backup file not found.'));
      }

      fs.copyFile(backupPath, DB_PATH, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }
}
