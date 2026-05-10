import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { Layout } from './components/Layout';
import { Messages } from './components/Messages';
import { Conferences } from './components/Conferences';
import { Proposals } from './components/Proposals';
import { Plugins } from './components/Plugins';
import { AuthScreen } from './components/AuthScreen';
import { NSA } from './components/NSA';
import { Actions } from './components/Actions';

const RootRoute = () => {
  const { user } = useAuth();
  if (user) {
    return <Navigate to="/dashboard" />;
  }
  return <AuthScreen />;
};

const Dashboard = () => {
  const { user } = useAuth();
  const [publicActions, setPublicActions] = useState<any[]>([]);
  const [publicMessages, setPublicMessages] = useState<any[]>([]);
  const [privateMessages, setPrivateMessages] = useState<any[]>([]);
  const [scenario, setScenario] = useState<string>('');
  const [isEditingScenario, setIsEditingScenario] = useState(false);
  const [editedScenario, setEditedScenario] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const fetchData = () => {
    if (!user) return;

    fetch('http://localhost:3002/api/user-actions')
      .then(res => res.json())
      .then(data => {
        setPublicActions(data.filter((a: any) => a.is_public === 1));
      });

    fetch(`http://localhost:3002/api/messages/${user.role.id}`)
      .then(res => res.json())
      .then(data => {
        const pMsgs = data.filter((m: any) => m.receiver_id === null);
        const privMsgs = data.filter((m: any) => m.receiver_id !== null);
        setPublicMessages(pMsgs);
        setPrivateMessages(privMsgs);
      });

    fetch('http://localhost:3002/api/scenario')
      .then(res => res.json())
      .then(data => {
        setScenario(data.content);
        setEditedScenario(data.content);
      });
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const handleGenerateScenario = () => {
    setIsGenerating(true);
    fetch('http://localhost:3002/api/scenario/generate', { method: 'POST' })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to generate scenario');
        setScenario(data.content);
        setEditedScenario(data.content);
      })
      .catch(err => {
        console.error(err);
        alert(`Error: ${err.message}`);
      })
      .finally(() => setIsGenerating(false));
  };

  const handleUpdateScenario = () => {
    setIsGenerating(true);
    fetch('http://localhost:3002/api/scenario/update', { method: 'POST' })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update scenario');
        setScenario(data.content);
        setEditedScenario(data.content);
      })
      .catch(err => {
        console.error(err);
        alert(`Error: ${err.message}`);
      })
      .finally(() => setIsGenerating(false));
  };

  const handleSaveScenario = () => {
    fetch('http://localhost:3002/api/scenario', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: editedScenario })
    })
    .then(res => res.json())
    .then(data => {
      setScenario(data.content);
      setIsEditingScenario(false);
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2>Welcome, {user?.character_name} of {user?.role.name}</h2>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <div className="badge badge-primary">{user?.philosophy}</div>
          </div>
        </div>
        {user?.role.is_facilitator && (
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="btn btn-ghost" onClick={handleGenerateScenario} disabled={isGenerating}>
              {scenario ? 'Regenerate Scenario' : 'Create Scenario'}
            </button>
            {scenario && (
              <button className="btn btn-ghost" onClick={handleUpdateScenario} disabled={isGenerating}>
                Update Scenario
              </button>
            )}
          </div>
        )}
      </div>

      {scenario && (
        <div className="glass-panel" style={{ border: '1px solid var(--accent-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, color: 'var(--accent-primary)' }}>Active Simulation Scenario</h3>
            {user?.role.is_facilitator && (
              <button className="btn btn-ghost" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={() => setIsEditingScenario(!isEditingScenario)}>
                {isEditingScenario ? 'Cancel' : 'Edit Narrative'}
              </button>
            )}
          </div>
          {isEditingScenario ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <textarea 
                className="form-control" 
                rows={10} 
                value={editedScenario} 
                onChange={e => setEditedScenario(e.target.value)}
              />
              <button className="btn btn-primary" onClick={handleSaveScenario} style={{ alignSelf: 'flex-end' }}>Save Changes</button>
            </div>
          ) : (
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: '1.8', fontSize: '1.05rem' }}>{scenario}</div>
          )}
        </div>
      )}

      {isGenerating && (
        <div style={{ textAlign: 'center', padding: '2rem', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '8px' }}>
          <p style={{ color: 'var(--accent-primary)', fontWeight: 'bold' }}>LLM is processing global events and drafting narrative... Please wait.</p>
        </div>
      )}

      <div style={{ display: 'flex', gap: '2rem', flex: 1, overflow: 'hidden' }}>
        <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <h3 style={{ color: 'var(--accent-primary)', marginBottom: '1rem' }}>Global Feed (Public)</h3>
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {publicActions.map(a => (
              <div key={`action-${a.id}`} style={{ padding: '0.75rem', background: 'rgba(59, 130, 246, 0.1)', borderLeft: '4px solid var(--accent-primary)', borderRadius: '4px' }}>
                <span style={{ fontWeight: 'bold' }}>{a.role_name}</span> took action: <span style={{ color: 'var(--accent-primary)' }}>{a.action_name}</span>
                {a.target_name && <span> targeting <span style={{ fontWeight: 'bold' }}>{a.target_name}</span></span>}
              </div>
            ))}
            {publicMessages.map(m => (
              <div key={`msg-${m.id}`} style={{ padding: '0.75rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '4px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                  <strong>{m.sender_name}</strong> • {new Date(m.timestamp).toLocaleTimeString()}
                </div>
                <div>{m.content}</div>
              </div>
            ))}
            {publicActions.length === 0 && publicMessages.length === 0 && <div style={{ color: 'var(--text-secondary)' }}>No public activities to display.</div>}
          </div>
        </div>

        <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <h3 style={{ color: 'var(--accent-warning)', marginBottom: '1rem' }}>Back Channel (Private)</h3>
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {privateMessages.map(m => (
              <div key={m.id} style={{ padding: '0.75rem', background: 'rgba(245, 158, 11, 0.1)', borderLeft: '4px solid var(--accent-warning)', borderRadius: '4px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                  <strong>{m.sender_name}</strong> to <strong>{m.receiver_name}</strong> • {new Date(m.timestamp).toLocaleTimeString()}
                </div>
                <div>{m.content}</div>
              </div>
            ))}
            {privateMessages.length === 0 && <div style={{ color: 'var(--text-secondary)' }}>No private messages.</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<RootRoute />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/conferences" element={<Conferences />} />
            <Route path="/proposals" element={<Proposals />} />
            <Route path="/actions" element={<Actions />} />
            <Route path="/plugins" element={<Plugins />} />
            <Route path="/nsa" element={<NSA />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
