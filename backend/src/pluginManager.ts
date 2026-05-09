import fs from 'fs';
import path from 'path';
import { db } from './db';

type PluginHook = (data: any, io: any, dbInstance: any) => void;

class PluginManager {
  private hooks: { [event: string]: PluginHook[] } = {};

  // Emits an event to all loaded plugins
  public emit(event: string, data: any, io: any) {
    if (this.hooks[event]) {
      this.hooks[event].forEach(hook => {
        try {
          hook(data, io, db);
        } catch (error) {
          console.error(`Plugin error on event ${event}:`, error);
        }
      });
    }
  }

  // Reloads all active plugins from the database
  public loadPlugins() {
    this.hooks = {}; // Clear existing hooks
    
    db.all('SELECT filename FROM plugins WHERE enabled = 1', (err, plugins) => {
      if (err) {
        console.error('Error loading plugins from DB:', err);
        return;
      }

      plugins.forEach((plugin: any) => {
        const pluginPath = path.resolve(__dirname, '../plugins', plugin.filename);
        if (fs.existsSync(pluginPath)) {
          try {
            // Delete from cache so we can reload if it changed
            delete require.cache[require.resolve(pluginPath)];
            
            const pluginModule = require(pluginPath);
            
            // Expected plugin structure: module.exports = { onMessage: (data, io, db) => { ... } }
            if (pluginModule.onMessage) {
              this.registerHook('message', pluginModule.onMessage);
            }
            if (pluginModule.onProposal) {
              this.registerHook('proposal', pluginModule.onProposal);
            }
            
            console.log(`Successfully loaded plugin: ${plugin.filename}`);
          } catch (error) {
            console.error(`Failed to load plugin ${plugin.filename}:`, error);
          }
        }
      });
    });
  }

  private registerHook(event: string, hook: PluginHook) {
    if (!this.hooks[event]) {
      this.hooks[event] = [];
    }
    this.hooks[event].push(hook);
  }
}

export const pluginManager = new PluginManager();
