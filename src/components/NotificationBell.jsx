import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDrive } from '../context/DriveContext';
import { formatDate } from '../lib/format';

export default function NotificationBell() {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead, tree, folderIndex, fileIndex } = useDrive();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const go = (n) => {
    markNotificationRead(n.id);
    setOpen(false);
    if (n.object_type === 'folder' && folderIndex.get(n.object_id)) nav(`/folders/${n.object_id}`);
    else if (n.object_type === 'file') {
      const f = fileIndex.get(n.object_id);
      nav(f?.folder_id && tree.get(f.folder_id) ? `/folders/${f.folder_id}` : '/shared');
    } else nav('/shared');
  };

  return (
    <div className="popover-wrap" ref={ref}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={open}>
        <Bell size={22} />
        {unreadCount > 0 && <span className="badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="popover notif">
          <header>
            <strong>Notifications</strong>
            <button className="btn text small" onClick={markAllNotificationsRead} disabled={!unreadCount}><CheckCheck size={16} /> Mark all as read</button>
          </header>
          {notifications.length === 0 ? <p className="empty-note">You're all caught up. Share invitations will show up here.</p> : (
            <ul>
              {notifications.map((n) => (
                <li key={n.id}>
                  <button className={n.is_read ? '' : 'unread'} onClick={() => go(n)}>
                    {!n.is_read && <i className="dot" aria-label="Unread" />}
                    <span className="notif-msg">{n.message}</span>
                    <small>{formatDate(n.created_at)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
