import Logo from '../components/Logo';

export default function SetupNotice() {
  return (
    <div className="auth-wrap">
      <div className="auth-card" style={{ width: 560, alignItems: 'flex-start' }}>
        <Logo size={48} />
        <h1>Connect Supabase</h1>
        <p className="muted">Create a <code>.env</code> file in the project root with your project's values, then restart <code>npm run dev</code>:</p>
        <pre className="code">{`VITE_SUPABASE_URL=https://xxxx.supabase.co\nVITE_SUPABASE_ANON_KEY=your-anon-key`}</pre>
        <p className="muted">Then run <code>supabase/schema.sql</code> in the Supabase SQL editor. See README.md for the full steps.</p>
      </div>
    </div>
  );
}
