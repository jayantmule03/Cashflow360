import { useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import './index.css';

function App() {
  const [signedIn, setSignedIn] = useState(!!localStorage.getItem('token'));
  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setSignedIn(false);
  }, []);
  const loginDone = useCallback(() => setSignedIn(true), []);

  return signedIn ? <Dashboard onLogout={logout} /> : <Login onDone={loginDone} />;
}

createRoot(document.getElementById('root')).render(<App />);
