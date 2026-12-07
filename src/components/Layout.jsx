import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Topbar from './Topbar';
import Sidebar from './Sidebar';
import Toast from './Toast';
import UploadPanel from './UploadPanel';
import { useDrive } from '../context/DriveContext';

export default function Layout() {
  const [nav, setNav] = useState(false);
  const { loading } = useDrive();
  return (
    <div className="app">
      <Topbar onMenu={() => setNav((n) => !n)} />
      <div className="body">
        <Sidebar open={nav} onClose={() => setNav(false)} />
        <main className="content" id="main">
          {loading ? <div className="loading"><div className="spinner" aria-label="Loading" /></div> : <Outlet />}
        </main>
      </div>
      <UploadPanel />
      <Toast />
    </div>
  );
}
