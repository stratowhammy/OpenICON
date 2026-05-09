import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';

export const Plugins = () => {
  const { role } = useAuth();
  const [plugins, setPlugins] = useState<any[]>([]);
  const [backups, setBackups] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchData = () => {
    fetch('http://localhost:3002/api/plugins')
      .then(res => res.json())
      .then(data => setPlugins(data));
    
    fetch('http://localhost:3002/api/backups')
      .then(res => res.json())
      .then(data => setBackups(data));
  };

  useEffect(() => {
    if (role?.is_facilitator) {
      fetchData();
    }
  }, [role]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name) return;
    setErrorMsg('');

    const formData = new FormData();
    formData.append('plugin', file);
    formData.append('name', name);
    formData.append('description', description);

    fetch('http://localhost:3002/api/plugins', {
      method: 'POST',
      body: formData
    })
    .then(async res => {
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Upload failed');
      } else {
        setFile(null);
        setName('');
        setDescription('');
        fetchData();
      }
    });
  };

  const handleToggle = (id: number, enabled: boolean) => {
    if (!enabled) {
      if (!confirm('Enabling this plugin will create a database snapshot. Proceed?')) return;
    }
    
    fetch(`http://localhost:3002/api/plugins/${id}/toggle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !enabled })
    }).then(async res => {
      if (!res.ok) {
        const data = await res.json();
        alert(data.error);
      }
      fetchData();
    });
  };

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this plugin?')) {
      fetch(`http://localhost:3002/api/plugins/${id}`, {
        method: 'DELETE'
      }).then(() => fetchData());
    }
  };

  const handleRestore = (filename: string) => {
    if (confirm(`CRITICAL WARNING: Restoring backup ${filename} will overwrite the current database and disconnect all users. Are you absolutely sure?`)) {
      fetch(`http://localhost:3002/api/backups/${filename}/restore`, {
        method: 'POST'
      }).then(async res => {
        const data = await res.json();
        alert(data.message || data.error);
        if (res.ok) {
          window.location.reload();
        }
      });
    }
  };

  if (!role?.is_facilitator) {
    return <div>Access Denied. You must be a Facilitator to view this page.</div>;
  }

  return (
    <div style={{ display: 'flex', gap: '2rem', height: '100%' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2rem', overflowY: 'auto' }}>
        <div className="glass-panel">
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

        <div className="glass-panel" style={{ border: '1px solid var(--accent-danger)' }}>
          <h3 style={{ color: 'var(--accent-danger)' }}>Simulation Rollback</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Snapshots are automatically taken before a plugin is enabled. Restoring a snapshot will overwrite the current simulation state.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem' }}>
            {backups.map(b => (
              <div key={b} style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', fontFamily: 'monospace' }}>{b}</span>
                <button className="btn btn-danger" style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem' }} onClick={() => handleRestore(b)}>Restore</button>
              </div>
            ))}
            {backups.length === 0 && <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>No backups available.</div>}
          </div>
        </div>
      </div>
      
      <div className="glass-panel" style={{ width: '350px', display: 'flex', flexDirection: 'column', height: 'fit-content' }}>
        <h3>Upload Plugin</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Upload a valid Node.js script (.js). It will be validated before saving.
        </p>
        {errorMsg && (
          <div style={{ padding: '0.75rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {errorMsg}
          </div>
        )}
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
