import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DriveProvider } from './context/DriveContext';
import { configured } from './lib/supabase';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import SetupNotice from './pages/SetupNotice';
import Home from './pages/Home';
import Browse from './pages/Browse';
import Shared from './pages/Shared';
import Recent from './pages/Recent';
import Starred from './pages/Starred';
import Trash from './pages/Trash';
import Search from './pages/Search';
import NotFound from './pages/NotFound';

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading full"><div className="spinner" aria-label="Loading" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <DriveProvider><Layout /></DriveProvider>;
}

export default function App() {
  if (!configured) return <SetupNotice />;
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<Home />} />
            <Route path="/drive" element={<Browse />} />
            <Route path="/folders/:id" element={<Browse />} />
            <Route path="/shared" element={<Shared />} />
            <Route path="/recent" element={<Recent />} />
            <Route path="/starred" element={<Starred />} />
            <Route path="/trash" element={<Trash />} />
            <Route path="/search" element={<Search />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
}
