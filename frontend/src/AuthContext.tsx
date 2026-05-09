import React, { createContext, useContext, useState, useEffect } from 'react';
import { socket } from './socket';

interface Role {
  id: number;
  name: string;
  is_facilitator: boolean;
  background: string;
  theme: string;
}

interface AuthContextType {
  role: Role | null;
  setRole: (role: Role | null) => void;
  setTheme: (theme: string) => void;
}

const AuthContext = createContext<AuthContextType>({ role: null, setRole: () => {}, setTheme: () => {} });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRoleState] = useState<Role | null>(() => {
    const saved = localStorage.getItem('role');
    return saved ? JSON.parse(saved) : null;
  });

  const setThemeClass = (theme: string) => {
    document.body.className = theme === 'default' ? '' : `theme-${theme}`;
  };

  const setTheme = (theme: string) => {
    if (role) {
      const updatedRole = { ...role, theme };
      setRoleState(updatedRole);
      localStorage.setItem('role', JSON.stringify(updatedRole));
      setThemeClass(theme);
      fetch(`http://localhost:3002/api/roles/${role.id}/theme`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme })
      });
    }
  };

  const setRole = (newRole: Role | null) => {
    setRoleState(newRole);
    if (newRole) {
      localStorage.setItem('role', JSON.stringify(newRole));
      socket.emit('join_role', newRole.id);
      setThemeClass(newRole.theme || 'default');
    } else {
      localStorage.removeItem('role');
      document.body.className = '';
    }
  };

  useEffect(() => {
    if (role) {
      socket.emit('join_role', role.id);
      setThemeClass(role.theme || 'default');
    }
  }, [role]);

  return <AuthContext.Provider value={{ role, setRole, setTheme }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
