import React, { useState, useEffect } from 'react';
import { socket } from '../socket';
import { useAuth } from '../AuthContext';

interface Message {
  id: number;
  sender_id: number;
  receiver_id: number | null;
  content: string;
  timestamp: string;
  is_inject: boolean;
  sender_name: string;
  receiver_name: string | null;
}

export const Messages = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [messages, setMessages] = useState<Message[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [composeTo, setComposeTo] = useState<string>('');
  const [composeContent, setComposeContent] = useState('');
  const [isInject, setIsInject] = useState(false);

  useEffect(() => {
    // Fetch initial messages
    if (role) {
      fetch(`http://localhost:3002/api/messages/${role.id}`)
        .then(res => res.json())
        .then(data => setMessages(data));
        
      fetch('http://localhost:3002/api/roles')
        .then(res => res.json())
        .then(data => setRoles(data));
    }

    const handleNewMessage = (msg: Message) => {
      setMessages(prev => [msg, ...prev]);
    };

    socket.on('new_message', handleNewMessage);
    return () => {
      socket.off('new_message', handleNewMessage);
    };
  }, [role]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeContent) return;

    socket.emit('send_message', {
      sender_id: role?.id,
      receiver_id: composeTo === 'public' || composeTo === '' ? null : parseInt(composeTo),
      content: composeContent,
      is_inject: isInject && role?.is_facilitator
    });
    setComposeContent('');
  };

  return (
    <div style={{ display: 'flex', gap: '2rem', height: '100%' }}>
      <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <h3>Inbox & Outbox</h3>
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', paddingRight: '0.5rem' }}>
          {messages.map((m) => {
            const isMe = m.sender_id === role?.id;
            return (
              <div key={m.id} style={{ 
                alignSelf: isMe ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                padding: '1rem',
                borderRadius: 'var(--border-radius)',
                backgroundColor: m.is_inject ? 'rgba(239, 68, 68, 0.2)' : (isMe ? 'rgba(59, 130, 246, 0.2)' : 'var(--bg-secondary)'),
                border: m.is_inject ? '1px solid var(--accent-danger)' : '1px solid transparent'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  <span>{m.is_inject ? '⚠️ SIMCON INJECT' : m.sender_name} {m.receiver_name ? `→ ${m.receiver_name}` : '→ Public'}</span>
                  <span>{new Date(m.timestamp).toLocaleTimeString()}</span>
                </div>
                <div>{m.content}</div>
              </div>
            );
          })}
        </div>
      </div>
      
      <div className="glass-panel" style={{ width: '350px', display: 'flex', flexDirection: 'column' }}>
        <h3>Compose Message</h3>
        <form onSubmit={handleSendMessage} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1 }}>
          <div className="form-group">
            <label className="form-label">To</label>
            <select className="form-control" value={composeTo} onChange={e => setComposeTo(e.target.value)}>
              <option value="public">Public (All Roles)</option>
              {roles.filter(r => r.id !== role?.id).map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <label className="form-label">Message</label>
            <textarea 
              className="form-control" 
              style={{ flex: 1, resize: 'none' }}
              value={composeContent}
              onChange={e => setComposeContent(e.target.value)}
              placeholder="Type your diplomatic cable here..."
            />
          </div>
          {role?.is_facilitator && (
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input type="checkbox" id="inject" checked={isInject} onChange={e => setIsInject(e.target.checked)} />
              <label htmlFor="inject" className="form-label" style={{ marginBottom: 0 }}>Send as Simcon Inject</label>
            </div>
          )}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Send Message</button>
        </form>
      </div>
    </div>
  );
};
