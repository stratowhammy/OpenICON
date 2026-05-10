import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { ShieldAlert } from 'lucide-react';

export const NSA = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [messages, setMessages] = useState<any[]>([]);

  useEffect(() => {
    if (isAuthenticated && role?.is_facilitator) {
      fetch('http://localhost:3002/api/messages/all') // We need an endpoint that returns all messages
        .then(res => res.json())
        .then(data => setMessages(data));
    }
  }, [isAuthenticated, role]);

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'admin123') {
      setIsAuthenticated(true);
    } else {
      alert('Access Denied: Incorrect Password');
      setPassword('');
    }
  };

  if (!role?.is_facilitator) {
    return <div>Access Denied. You must be a Facilitator to view this page.</div>;
  }

  if (!isAuthenticated) {
    return (
      <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <div className="glass-panel" style={{ width: '400px', textAlign: 'center', border: '1px solid var(--accent-danger)' }}>
          <ShieldAlert size={48} color="var(--accent-danger)" style={{ marginBottom: '1rem' }} />
          <h2 style={{ color: 'var(--accent-danger)', marginBottom: '0.5rem' }}>NSA GLOBAL OVERSIGHT</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>Restricted Access. Enter Administrator Password.</p>
          <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input 
              type="password" 
              className="form-control" 
              placeholder="Password" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              autoFocus
            />
            <button type="submit" className="btn btn-danger">Authenticate</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
        <ShieldAlert size={32} color="var(--accent-danger)" />
        <h2 style={{ color: 'var(--accent-danger)', margin: 0 }}>NSA COMMUNICATIONS INTERCEPT</h2>
      </div>
      
      <div className="glass-panel" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', border: '1px solid var(--accent-danger)' }}>
        {messages.map(msg => (
          <div key={msg.id} style={{ padding: '1rem', background: 'rgba(0,0,0,0.3)', borderRadius: '6px', borderLeft: `4px solid ${msg.receiver_id ? 'var(--accent-primary)' : 'var(--accent-secondary)'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <span>
                <strong>{msg.sender_name}</strong> 
                {msg.receiver_id ? ` → ${msg.receiver_name}` : ' (Public Broadcast)'}
              </span>
              <span>{new Date(msg.timestamp).toLocaleString()}</span>
            </div>
            <div>{msg.content}</div>
          </div>
        ))}
        {messages.length === 0 && <div style={{ color: 'var(--text-secondary)' }}>No communications intercepted.</div>}
      </div>
    </div>
  );
};
