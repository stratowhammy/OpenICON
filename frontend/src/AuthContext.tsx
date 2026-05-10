import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { socket } from './socket';

export interface User {
  id: number;
  username: string;
  character_name: string;
  philosophy: string;
  personality_scores: any;
  role: {
    id: number;
    name: string;
    is_facilitator: boolean;
    theme: string;
  };
}

interface AuthContextType {
  user: User | null;
  login: (user: User) => void;
  logout: () => void;
  setTheme: (theme: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    if (user) {
      document.documentElement.setAttribute('data-theme', user.role.theme || 'default');
      socket.emit('join_role', user.role.id);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [user]);

  const login = (userData: User) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    socket.emit('join_role', userData.role.id);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  const setTheme = (theme: string) => {
    if (user) {
      const updatedUser = { ...user, role: { ...user.role, theme } };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      fetch(`http://localhost:3002/api/roles/${user.role.id}/theme`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme })
      });
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, setTheme }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
