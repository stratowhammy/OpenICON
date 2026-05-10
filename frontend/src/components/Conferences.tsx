import React, { useState, useEffect, useRef } from 'react';
import { socket } from '../socket';
import { useAuth } from '../AuthContext';

export const Conferences = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [conferences, setConferences] = useState<any[]>([]);
  const [activeConfId, setActiveConfId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [composeContent, setComposeContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('http://localhost:3002/api/conferences')
      .then(res => res.json())
      .then(data => {
        setConferences(data);
        if (data.length > 0) setActiveConfId(data[0].id);
      });
  }, []);

  useEffect(() => {
    if (activeConfId) {
      socket.emit('join_conference', activeConfId);
      fetch(`http://localhost:3002/api/conferences/${activeConfId}/messages`)
        .then(res => res.json())
        .then(data => setMessages(data));
    }
  }, [activeConfId]);

  useEffect(() => {
    const handleNewConfMessage = (msg: any) => {
      if (msg.conference_id === activeConfId) {
        setMessages(prev => [...prev, msg]);
      }
    };
    socket.on('new_conference_message', handleNewConfMessage);
    return () => {
      socket.off('new_conference_message', handleNewConfMessage);
    };
  }, [activeConfId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeContent || !activeConfId || !role) return;

    socket.emit('send_conference_message', {
      conference_id: activeConfId,
      sender_id: role.id,
      content: composeContent
    });
    setComposeContent('');
  };

  const activeConf = conferences.find(c => c.id === activeConfId);

  return (
    <div style={{ display: 'flex', gap: '2rem', height: '100%' }}>
      <div className="glass-panel" style={{ width: '250px', display: 'flex', flexDirection: 'column' }}>
        <h3>Rooms</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {conferences.map(c => (
            <button 
              key={c.id} 
              className={`btn ${activeConfId === c.id ? 'btn-primary' : 'btn-ghost'}`}
              style={{ justifyContent: 'flex-start' }}
              onClick={() => setActiveConfId(c.id)}
            >
              # {c.name}
            </button>
          ))}
        </div>
      </div>
      
      <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {activeConf ? (
          <>
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>{activeConf.name}</h3>
              <p style={{ margin: 0, fontSize: '0.85rem' }}>{activeConf.description}</p>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', paddingRight: '0.5rem' }}>
              {messages.map((m) => {
                const isMe = m.sender_id === role?.id;
                return (
                  <div key={m.id} style={{ 
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '80%',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--border-radius)',
                    backgroundColor: isMe ? 'rgba(59, 130, 246, 0.2)' : 'var(--bg-secondary)',
                  }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                      {m.sender_name} • {new Date(m.timestamp).toLocaleTimeString()}
                    </div>
                    <div>{m.content}</div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <input 
                type="text" 
                className="form-control" 
                placeholder={`Message #${activeConf.name}...`}
                value={composeContent}
                onChange={e => setComposeContent(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">Send</button>
            </form>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            Select a conference room to join the discussion.
          </div>
        )}
      </div>
    </div>
  );
};
