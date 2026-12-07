import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

export default function AuthPage() {
  const { user, signIn, signUp, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setInfo('');
    const { data, error: err } = mode === 'signin' ? await signIn(email, password) : await signUp(name, email, password);
    setBusy(false);
    if (err) return setError(err.message);
    if (mode === 'signup' && !data.session) setInfo('Check your email to confirm your account, then sign in.');
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Logo size={48} />
        <h1>{mode === 'signin' ? 'Sign in' : 'Create your account'}</h1>
        <p className="muted">{mode === 'signin' ? 'to continue to Drive' : 'to start using Drive'}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Full name<input className="field" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></label>}
          <label>Email<input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label>Password<input className="field" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          {info && <p className="info" role="status">{info}</p>}
          <div className="auth-actions">
            <button type="button" className="btn text primary" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setInfo(''); }}>
              {mode === 'signin' ? 'Create account' : 'Sign in instead'}
            </button>
            <button className="btn filled" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
          </div>
        </form>
        <div className="or"><span>or</span></div>
        <button className="btn outlined wide" onClick={signInWithGoogle}>Continue with Google</button>
      </div>
    </div>
  );
}
