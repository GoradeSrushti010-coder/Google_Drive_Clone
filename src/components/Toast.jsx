import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useDrive } from '../context/DriveContext';

export default function Toast() {
  const { toast, setToast } = useDrive();
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast, setToast]);
  if (!toast) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{toast.message}</span>
      {toast.action && <button className="toast-action" onClick={() => { setToast(null); toast.action.fn(); }}>{toast.action.label}</button>}
      <button className="icon-btn dark" onClick={() => setToast(null)} aria-label="Dismiss"><X size={18} /></button>
    </div>
  );
}
