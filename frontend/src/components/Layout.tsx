import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { LogOut, Home, MessageSquare, Users, FileText } from 'lucide-react';

export const Layout: React.FC = () => {
  const { role, setRole, setTheme } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    setRole(null);
    navigate('/');
  };

  if (!role) {
    return <Outlet />; // If not logged in, render the login page
  }

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: <Home size={20} /> },
    { name: 'Messages', path: '/messages', icon: <MessageSquare size={20} /> },
    { name: 'Conferences', path: '/conferences', icon: <Users size={20} /> },
    { name: 'Proposals', path: '/proposals', icon: <FileText size={20} /> },
  ];

  if (role.is_facilitator) {
    navItems.push({ name: 'Plugins (Admin)', path: '/plugins', icon: <FileText size={20} /> }); // Using FileText as generic icon, maybe we should use Settings but FileText works. Wait, I'll import Settings if I can, but I only imported what I had. I will use FileText for now. Let me just use it.
  }

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ margin: 0, color: 'var(--accent-primary)', fontSize: '1.5rem' }}>OpenICON</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Simulation Platform</p>
        </div>
        
        <nav style={{ flex: 1, padding: '1.5rem 0' }}>
          <ul style={{ listStyle: 'none' }}>
            {navItems.map((item) => {
              const isActive = location.pathname.startsWith(item.path);
              return (
                <li key={item.name}>
                  <Link
                    to={item.path}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.75rem 1.5rem',
                      textDecoration: 'none',
                      color: isActive ? 'var(--accent-primary)' : 'var(--text-primary)',
                      backgroundColor: isActive ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                      borderRight: isActive ? '3px solid var(--accent-primary)' : '3px solid transparent',
                      transition: 'var(--transition)',
                      fontWeight: isActive ? 600 : 400
                    }}
                  >
                    {item.icon}
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Logged in as</div>
            <div style={{ fontWeight: 600 }}>{role.name}</div>
            {role.is_facilitator ? (
              <span className="badge badge-danger" style={{ marginTop: '0.5rem' }}>Simcon</span>
            ) : (
              <span className="badge badge-primary" style={{ marginTop: '0.5rem' }}>Participant</span>
            )}
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label className="form-label">Theme</label>
            <select 
              className="form-control" 
              style={{ padding: '0.5rem' }}
              value={role.theme || 'default'} 
              onChange={e => setTheme(e.target.value)}
            >
              <option value="default">Dark Glass</option>
              <option value="light">Light Mode</option>
              <option value="retro">Cyber Retro</option>
            </select>
          </div>
          <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={handleLogout}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h3 style={{ margin: 0 }}>{navItems.find(i => location.pathname.startsWith(i.path))?.name || 'OpenICON'}</h3>
          </div>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Server: <span style={{ color: 'var(--accent-success)' }}>● Connected</span></span>
          </div>
        </header>
        <div className="content-area">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
