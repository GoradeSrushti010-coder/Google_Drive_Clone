import { useState } from 'react';
import Modal from './Modal';

export default function PromptDialog({ title, initial = '', confirmLabel = 'OK', onSubmit, onClose }) {
  const [value, setValue] = useState(initial);
  const submit = (e) => { e.preventDefault(); if (value.trim()) { onSubmit(value.trim()); onClose(); } };
  return (
    <Modal title={title} onClose={onClose} width={400}
      footer={<>
        <button className="btn text" onClick={onClose}>Cancel</button>
        <button className="btn text primary" onClick={submit} disabled={!value.trim()}>{confirmLabel}</button>
      </>}>
      <form onSubmit={submit}>
        <input className="field" autoFocus value={value} onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()} aria-label={title} />
      </form>
    </Modal>
  );
}
