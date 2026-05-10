import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';

export const Plugins = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [plugins, setPlugins] = useState<any[]>([]);
  const [backups, setBackups] = useState<string[]>([]);
  const [inviteCodes, setInviteCodes] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [selectedRoleForInvite, setSelectedRoleForInvite] = useState('');
  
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

    fetch('http://localhost:3002/api/invite-codes')
      .then(res => res.json())
      .then(data => setInviteCodes(data));

    fetch('http://localhost:3002/api/roles')
      .then(res => res.json())
      .then(data => {
        setRoles(data);
        if (data.length > 0) setSelectedRoleForInvite(data[0].id.toString());
      });
  };

  useEffect(() => {
    if (role?.is_facilitator) {
      fetchData();
    }
  }, [role]);

  const handleCreateInvite = (e: React.FormEvent) => {
    e.preventDefault();
    fetch('http://localhost:3002/api/invite-codes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role_id: parseInt(selectedRoleForInvite) })
    })
    .then(res => res.json())
    .then(() => fetchData());
  };

  // ... rest of upload/toggle/delete/restore handlers ...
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
    }).then(() => fetchData());
  };

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this plugin?')) {
      fetch(`http://localhost:3002/api/plugins/${id}`, { method: 'DELETE' }).then(() => fetchData());
    }
  };

  const handleRestore = (filename: string) => {
    if (confirm(`CRITICAL WARNING: Restoring backup ${filename} will overwrite the current database and disconnect all users. Are you absolutely sure?`)) {
      fetch(`http://localhost:3002/api/backups/${filename}/restore`, { method: 'POST' }).then(() => window.location.reload());
    }
  };

  if (!role?.is_facilitator) return <div>Access Denied.</div>;

  return (
    <div style={{ display: 'flex', gap: '2rem', height: '100%', overflowY: 'auto', paddingRight: '1rem' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        <div className="glass-panel" style={{ border: '1px solid var(--accent-primary)' }}>
          <h3 style={{ color: 'var(--accent-primary)' }}>Invite Codes</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Generate codes for players to register for specific countries.</p>
          <form onSubmit={handleCreateInvite} style={{ display: 'flex', gap: '1rem', marginTop: '1rem', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Select Country/Role</label>
              <select className="form-control" value={selectedRoleForInvite} onChange={e => setSelectedRoleForInvite(e.target.value)}>
                {roles.filter(r => !r.is_facilitator).map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Generate Code</button>
          </form>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.5rem', marginTop: '1rem' }}>
            {inviteCodes.map(i => (
              <div key={i.id} style={{ padding: '0.5rem', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', textAlign: 'center', opacity: i.used_by_user_id ? 0.5 : 1 }}>
                <div style={{ fontSize: '1.2rem', fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: '2px', color: 'var(--accent-primary)' }}>{i.code}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{i.role_name}</div>
                <div style={{ fontSize: '0.7rem', marginTop: '0.25rem' }}>{i.used_by_user_id ? 'Used' : 'Available'}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel">
          <h3>Installed Plugins</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            {plugins.map(p => (
              <div key={p.id} style={{ padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h4 style={{ margin: 0 }}>{p.name}</h4>
                  <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem' }}>{p.description}</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className={`btn ${p.enabled ? 'btn-success' : 'btn-ghost'}`} onClick={() => handleToggle(p.id, p.enabled)}>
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
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Snapshots are automatically taken before a plugin is enabled.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem' }}>
            {backups.map(b => (
              <div key={b} style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', fontFamily: 'monospace' }}>{b}</span>
                <button className="btn btn-danger" style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem' }} onClick={() => handleRestore(b)}>Restore</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      <div className="glass-panel" style={{ width: '350px', display: 'flex', flexDirection: 'column', height: 'fit-content' }}>
        <h3>Upload Plugin</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Upload a valid Node.js script (.js).</p>
        {errorMsg && <div style={{ color: '#fca5a5', marginBottom: '1rem', fontSize: '0.85rem' }}>{errorMsg}</div>}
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
