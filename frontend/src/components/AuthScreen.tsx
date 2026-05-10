import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import { useNavigate } from 'react-router-dom';

export const AuthScreen = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'invite' | 'register'>('login');
  
  // Login State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  
  // Invite State
  const [inviteCode, setInviteCode] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  const [characterOptions, setCharacterOptions] = useState<any[]>([]);
  const [roleInfo, setRoleInfo] = useState<{ id: number, name: string } | null>(null);

  // Register State
  const [selectedCharIndex, setSelectedCharIndex] = useState<number>(-1);
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetch('http://localhost:3002/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })
    .then(async res => {
      if (!res.ok) {
        const data = await res.json();
        alert(data.error);
        return;
      }
      const user = await res.json();
      login(user);
      navigate('/dashboard');
    });
  };

  const handleInviteCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    setLoadingCharacters(true);
    fetch(`http://localhost:3002/api/register/characters?code=${inviteCode}`)
      .then(async res => {
        const data = await res.json();
        if (!res.ok) {
          setInviteError(data.error || 'Failed to validate invite code.');
          setLoadingCharacters(false);
          return;
        }
        setRoleInfo({ id: data.role_id, name: data.role_name });
        setCharacterOptions(data.characters);
        setMode('register');
        setLoadingCharacters(false);
      });
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCharIndex === -1) {
      alert("Please select a character.");
      return;
    }
    const char = characterOptions[selectedCharIndex];
    fetch('http://localhost:3002/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: inviteCode,
        username: regUsername,
        password: regPassword,
        character_name: char.name,
        philosophy: char.philosophy,
        personality_scores: char.scores
      })
    })
    .then(async res => {
      if (!res.ok) {
        const data = await res.json();
        alert(data.error);
        return;
      }
      // Auto login after register
      fetch('http://localhost:3002/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: regUsername, password: regPassword })
      })
      .then(res => res.json())
      .then(user => {
        login(user);
        navigate('/dashboard');
      });
    });
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div className="glass-panel" style={{ width: mode === 'register' ? '800px' : '400px', transition: 'width 0.3s ease' }}>
        <h1 style={{ color: 'var(--accent-primary)', marginBottom: '1.5rem', textAlign: 'center' }}>OpenICON</h1>

        {mode === 'login' && (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ textAlign: 'center', marginBottom: '1rem' }}>Sign In</h2>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input className="form-control" value={username} onChange={e => setUsername(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>Login</button>
            <div style={{ textAlign: 'center', marginTop: '1rem' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setMode('invite')}>I have an Invite Code</button>
            </div>
          </form>
        )}

        {mode === 'invite' && (
          <form onSubmit={handleInviteCheck} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ textAlign: 'center', marginBottom: '1rem' }}>Join Simulation</h2>
            <div className="form-group">
              <label className="form-label">Invite Code</label>
              <input className="form-control" style={{ textTransform: 'uppercase', letterSpacing: '2px', textAlign: 'center' }} value={inviteCode} onChange={e => setInviteCode(e.target.value)} required />
            </div>
            {inviteError && <div style={{ color: '#fca5a5', fontSize: '0.9rem', textAlign: 'center' }}>{inviteError}</div>}
            
            <button type="submit" className="btn btn-primary" disabled={loadingCharacters} style={{ marginTop: '1rem' }}>
              {loadingCharacters ? 'Generating Characters...' : 'Validate Code'}
            </button>
            <div style={{ textAlign: 'center', marginTop: '1rem' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setMode('login')}>Back to Login</button>
            </div>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ textAlign: 'center' }}>
              <h2>Select Your Character</h2>
              <p style={{ color: 'var(--text-secondary)' }}>You are representing <strong>{roleInfo?.name}</strong>.</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
              {characterOptions.map((char, idx) => (
                <div 
                  key={idx} 
                  onClick={() => setSelectedCharIndex(idx)}
                  style={{ 
                    padding: '1rem', 
                    border: selectedCharIndex === idx ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)', 
                    borderRadius: 'var(--border-radius)',
                    cursor: 'pointer',
                    background: selectedCharIndex === idx ? 'rgba(255,255,255,0.05)' : 'transparent',
                    display: 'flex', flexDirection: 'column', gap: '0.5rem'
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--accent-primary)' }}>{char.name}</h3>
                  <div className="badge badge-primary" style={{ alignSelf: 'flex-start' }}>{char.philosophy}</div>
                  <p style={{ fontSize: '0.85rem', flex: 1 }}>{char.background}</p>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Choose a Username</label>
                <input className="form-control" value={regUsername} onChange={e => setRegUsername(e.target.value)} required />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Choose a Password</label>
                <input type="password" className="form-control" value={regPassword} onChange={e => setRegPassword(e.target.value)} required />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setMode('invite')} style={{ flex: 1 }}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={selectedCharIndex === -1} style={{ flex: 2 }}>Complete Registration</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
