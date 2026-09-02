import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState({
    id: 1,
    username: 'testuser',
    first_name: 'Test',
    last_name: 'User',
    email: 'test@test.com'
  });

  const login = async () => {};
  const register = async () => {};
  const logout = async () => {};
  const updateProfile = async (data) => {
    setUser({ ...user, ...data });
    return data;
  };

  return (
    <AuthContext.Provider value={{ user, loading: false, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
