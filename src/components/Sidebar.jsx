import { useEffect, useRef, useState } from 'react';
import { NavLink, useMatch } from 'react-router-dom';
import { Plus, Home, HardDrive, Users, Clock, Star, Trash2, FolderPlus, FileUp, FolderUp, Cloud } from 'lucide-react';
import { useDrive, STORAGE_QUOTA } from '../context/DriveContext';
import { formatBytes } from '../lib/format';
import { fromInput } from '../lib/dropFiles';
import PromptDialog from './PromptDialog';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/drive', label: 'My Drive', icon: HardDrive },
  { to: '/shared', label: 'Shared with me', icon: Users },
  { to: '/recent', label: 'Recent', icon: Clock },
  { to: '/starred', label: 'Starred', icon: Star },
  { to: '/trash', label: 'Bin', icon: Trash2 },
];

export default function Sidebar({ open, onClose }) {
  const { createFolder, uploadEntries, storageUsed, tree, can } = useDrive();
  const folderMatch = useMatch('/folders/:id');
  const currentFolder = folderMatch ? tree.get(folderMatch.params.id) : null;
  const parentId = currentFolder && can({ ...currentFolder, type: 'folder' }, 'editor') ? currentFolder.id : null;
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState(false);
  const wrap = useRef(null), fileIn = useRef(null), dirIn = useRef(null);

  useEffect(() => {
    const close = (e) => wrap.current && !wrap.current.contains(e.target) && setMenu(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const pick = (e) => { uploadEntries(fromInput(e.target.files), parentId); e.target.value = ''; };
  const pct = Math.min(100, (storageUsed / STORAGE_QUOTA) * 100);

  return (
    <>
      {open && <div className="nav-scrim" onClick={onClose} />}
      <nav className={`sidebar ${open ? 'open' : ''}`} aria-label="Main">
        <div className="popover-wrap" ref={wrap}>
          <button className="new-btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}><Plus size={24} /> New</button>
          {menu && (
            <ul className="menu new-menu" role="menu">
              <li><button role="menuitem" onClick={() => { setMenu(false); setDialog(true); }}><FolderPlus size={18} /> New folder</button></li>
              <li className="menu-divider" role="separator" />
              <li><button role="menuitem" onClick={() => { setMenu(false); fileIn.current.click(); }}><FileUp size={18} /> File upload</button></li>
              <li><button role="menuitem" onClick={() => { setMenu(false); dirIn.current.click(); }}><FolderUp size={18} /> Folder upload</button></li>
            </ul>
          )}
        </div>
        <input ref={fileIn} type="file" multiple hidden onChange={pick} />
        <input ref={dirIn} type="file" hidden onChange={pick} webkitdirectory="" directory="" multiple />

        <ul className="nav-list">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} onClick={onClose} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Icon size={20} /> <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="storage">
          <div className="storage-title"><Cloud size={20} /> <span>Storage</span></div>
          <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${Math.max(pct, 1)}%` }} /></div>
          <small>{formatBytes(storageUsed)} of 15 GB used</small>
        </div>
      </nav>
      {dialog && <PromptDialog title="New folder" initial="Untitled folder" confirmLabel="Create" onSubmit={(n) => createFolder(n, parentId)} onClose={() => setDialog(false)} />}
    </>
  );
}
