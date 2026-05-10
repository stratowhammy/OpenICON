import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { LogOut, Home, MessageSquare, Users, FileText, Settings } from 'lucide-react';

export const Layout: React.FC = () => {
  const { user, logout, setTheme } = useAuth();
  const role = user?.role;
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: <Home size={20} /> },
    { name: 'Messages', path: '/messages', icon: <MessageSquare size={20} /> },
    { name: 'Conferences', path: '/conferences', icon: <Users size={20} /> },
    { name: 'Proposals', path: '/proposals', icon: <FileText size={20} /> },
    { name: 'Actions', path: '/actions', icon: <FileText size={20} /> },
  ];

  if (role?.is_facilitator) {
    navItems.push({ name: 'NSA Dashboard', path: '/nsa', icon: <Settings size={20} /> });
    navItems.push({ name: 'Admin Panel', path: '/plugins', icon: <Settings size={20} /> });
  }

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2 style={{ color: 'var(--accent-primary)', fontSize: '1.5rem', marginBottom: '0.25rem' }}>OpenICON</h2>
          <div className="badge badge-primary" style={{ fontSize: '0.75rem', marginTop: '0.5rem' }}>
            {user?.character_name} - {role?.name}
          </div>
        </div>
        
        <nav className="sidebar-nav">
          {navItems.map(item => (
            <Link 
              key={item.name} 
              to={item.path}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            >
              {item.icon}
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>Theme</label>
            <select 
              className="form-control" 
              value={role?.theme || 'default'} 
              onChange={e => setTheme(e.target.value)}
            >
              <option value="default">Dark Glass</option>
              <option value="light">Light Mode</option>
              <option value="cyber">Cyber Retro</option>
            </select>
          </div>
          <button className="btn btn-ghost" onClick={handleLogout} style={{ width: '100%', justifyContent: 'flex-start' }}>
            <LogOut size={20} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
};
