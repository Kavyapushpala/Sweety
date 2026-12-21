import { useState } from 'react';
import { getToken, setToken } from './api.js';
import AuthForm from './components/AuthForm.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const [user, setUser] = useState(() => {
    try { return getToken() ? JSON.parse(localStorage.getItem('sweety_user')) : null; } catch { return null; }
  });

  const onAuth = ({ token, user }) => {
    setToken(token);
    localStorage.setItem('sweety_user', JSON.stringify(user));
    setUser(user);
  };
  const logout = () => {
    setToken(null);
    localStorage.removeItem('sweety_user');
    setUser(null);
  };

  return (
    <div className="shell">
      <header className="top">
        <h1>🍬 Sweety</h1>
        {user && (
          <div className="who">
            <span>{user.name}</span>
            <button className="link" onClick={logout}>Log out</button>
          </div>
        )}
      </header>
      {user ? <Dashboard onLogout={logout} /> : <AuthForm onAuth={onAuth} />}
    </div>
  );
}
