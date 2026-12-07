import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X, Undo2, Redo2, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDrive } from '../context/DriveContext';
import Logo from './Logo';
import NotificationBell from './NotificationBell';

export default function Topbar({ onMenu }) {
  const { signOut } = useAuth();
  const { profile, undo, redo } = useDrive();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setMenu(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const submit = (e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); };
  const initial = (profile?.name || profile?.email || '?')[0].toUpperCase();

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Main menu"><Menu size={24} /></button>
      <Link to="/" className="brand" aria-label="Drive home"><Logo size={36} /><span>Drive</span></Link>
      <form className="searchbar" onSubmit={submit} role="search">
        <button type="submit" className="icon-btn" aria-label="Search"><Search size={22} /></button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search in Drive" aria-label="Search in Drive" />
        {q && <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQ('')}><X size={20} /></button>}
      </form>
      <div className="top-actions">
        <button className="icon-btn" onClick={undo} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)"><Undo2 size={22} /></button>
        <button className="icon-btn" onClick={redo} aria-label="Redo (Ctrl+Shift+Z)" title="Redo (Ctrl+Shift+Z)"><Redo2 size={22} /></button>
        <NotificationBell />
        <div className="popover-wrap" ref={ref}>
          <button className="avatar" onClick={() => setMenu((m) => !m)} aria-label="Account" aria-expanded={menu}>{initial}</button>
          {menu && (
            <div className="popover account">
              <span className="avatar lg">{initial}</span>
              <strong>{profile?.name}</strong>
              <small>{profile?.email}</small>
              <button className="btn outlined" onClick={signOut}><LogOut size={18} /> Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
