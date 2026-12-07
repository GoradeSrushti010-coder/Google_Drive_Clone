import Modal from './Modal';

export default function ConfirmDialog({ title, message, confirmLabel = 'Delete forever', onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose} width={420}
      footer={<>
        <button className="btn text" onClick={onClose}>Cancel</button>
        <button className="btn text primary" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </>}>
      <p className="muted">{message}</p>
    </Modal>
  );
}
