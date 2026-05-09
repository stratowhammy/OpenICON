import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';

export const Plugins = () => {
  const { role } = useAuth();
  const [plugins, setPlugins] = useState<any[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const fetchPlugins = () => {
    fetch('http://localhost:3002/api/plugins')
      .then(res => res.json())
      .then(data => setPlugins(data));
  };

  useEffect(() => {
    if (role?.is_facilitator) {
      fetchPlugins();
    }
  }, [role]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name) return;

    const formData = new FormData();
    formData.append('plugin', file);
    formData.append('name', name);
    formData.append('description', description);

    fetch('http://localhost:3002/api/plugins', {
      method: 'POST',
      body: formData
    })
    .then(res => res.json())
    .then(() => {
      setFile(null);
      setName('');
      setDescription('');
      fetchPlugins();
    });
  };

  const handleToggle = (id: number, enabled: boolean) => {
    fetch(`http://localhost:3002/api/plugins/${id}/toggle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !enabled })
    }).then(() => fetchPlugins());
  };

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this plugin?')) {
      fetch(`http://localhost:3002/api/plugins/${id}`, {
        method: 'DELETE'
      }).then(() => fetchPlugins());
    }
  };

  if (!role?.is_facilitator) {
    return <div>Access Denied. You must be a Facilitator to view this page.</div>;
  }

  return (
    <div style={{ display: 'flex', gap: '2rem', height: '100%' }}>
      <div className="glass-panel" style={{ flex: 1, overflowY: 'auto' }}>
        <h3>Installed Plugins</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
          {plugins.map(p => (
            <div key={p.id} style={{ padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h4 style={{ margin: 0 }}>{p.name}</h4>
                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem' }}>{p.description}</p>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>File: {p.filename}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  className={`btn ${p.enabled ? 'btn-success' : 'btn-ghost'}`}
                  onClick={() => handleToggle(p.id, p.enabled)}
                >
                  {p.enabled ? 'Enabled' : 'Disabled'}
                </button>
                <button className="btn btn-danger" onClick={() => handleDelete(p.id)}>Delete</button>
              </div>
            </div>
          ))}
          {plugins.length === 0 && <div style={{ color: 'var(--text-secondary)' }}>No plugins installed.</div>}
        </div>
      </div>
      
      <div className="glass-panel" style={{ width: '350px', display: 'flex', flexDirection: 'column', height: 'fit-content' }}>
        <h3>Upload Plugin</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Upload a valid Node.js script (.js) that exports hooks (e.g., `onMessage`).
        </p>
        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Plugin Name</label>
            <input type="text" className="form-control" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" value={description} onChange={e => setDescription(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">JavaScript File</label>
            <input type="file" accept=".js" className="form-control" onChange={e => setFile(e.target.files?.[0] || null)} required />
          </div>
          <button type="submit" className="btn btn-primary">Upload Plugin</button>
        </form>
      </div>
    </div>
  );
};
