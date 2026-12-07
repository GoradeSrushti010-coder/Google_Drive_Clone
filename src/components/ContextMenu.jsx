import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// items: [{ label, icon: Icon, onClick, disabled, divider }]
export default function ContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const r = ref.current.getBoundingClientRect();
    setPos({
      left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)),
    });
  }, [x, y]);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('mousedown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <ul ref={ref} className="menu" style={pos} role="menu" onMouseDown={(e) => e.stopPropagation()}>
      {items.map((it, i) => it.divider ? <li key={i} className="menu-divider" role="separator" /> : (
        <li key={i}>
          <button role="menuitem" disabled={it.disabled} onClick={() => { onClose(); it.onClick(); }}>
            {it.icon ? <it.icon size={18} /> : <span style={{ width: 18 }} />}
            <span>{it.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
