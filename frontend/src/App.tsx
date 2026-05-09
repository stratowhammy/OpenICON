import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { Layout } from './components/Layout';
import { Messages } from './components/Messages';
import { Conferences } from './components/Conferences';
import { Proposals } from './components/Proposals';
import { Plugins } from './components/Plugins';

const Login = () => {
  const { setRole, role } = useAuth();
  const [roles, setRoles] = React.useState<any[]>([]);

  React.useEffect(() => {
    fetch('http://localhost:3002/api/roles')
      .then(res => res.json())
      .then(data => setRoles(data));
  }, []);

  if (role) {
    return <Navigate to="/dashboard" />;
  }

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <div className="glass-panel" style={{ width: '400px', textAlign: 'center' }}>
        <h1 style={{ color: 'var(--accent-primary)', marginBottom: '0.5rem' }}>OpenICON</h1>
        <p style={{ marginBottom: '2rem' }}>Sign in to join the simulation.</p>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {roles.map(r => (
            <button key={r.id} className="btn btn-ghost" onClick={() => setRole(r)} style={{ justifyContent: 'space-between' }}>
              {r.name}
              {r.is_facilitator ? <span className="badge badge-danger">Simcon</span> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { role } = useAuth();
  return (
    <div>
      <h2>Welcome, {role?.name}</h2>
      <div className="glass-panel" style={{ marginTop: '2rem' }}>
        <h3>Background Information</h3>
        <p style={{ whiteSpace: 'pre-wrap' }}>{role?.background}</p>
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/conferences" element={<Conferences />} />
            <Route path="/proposals" element={<Proposals />} />
            <Route path="/plugins" element={<Plugins />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
