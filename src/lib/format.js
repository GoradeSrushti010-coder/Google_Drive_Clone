import {
  Folder, File, FileText, FileImage, FileVideo, FileAudio, FileArchive, FileSpreadsheet, FileCode, Presentation,
} from 'lucide-react';

export function formatBytes(b) {
  if (b == null) return '—';
  if (b === 0) return '0 bytes';
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), units.length - 1);
  const v = b / 1024 ** i;
  return `${i === 0 ? v : v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

export function formatDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  const now = new Date();
  if (dt.toDateString() === now.toDateString()) return dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return dt.toLocaleDateString([], {
    month: 'short', day: 'numeric', year: dt.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function daysLeftInTrash(trashedAt) {
  const left = 30 - Math.floor((Date.now() - new Date(trashedAt).getTime()) / 86400000);
  return Math.max(0, left);
}

const ext = (n) => (n.includes('.') ? n.split('.').pop().toLowerCase() : '');

// Maps a file to the icon, colour and label Drive uses for its type
export function kindOf(item) {
  if (item.type === 'folder') return { key: 'folder', label: 'Folder', Icon: Folder, color: '#5f6368' };
  const m = item.mime_type || '';
  const e = ext(item.name);
  if (m === 'application/pdf' || e === 'pdf') return { key: 'pdf', label: 'PDF', Icon: FileText, color: '#d93025' };
  if (m.startsWith('image/')) return { key: 'image', label: 'Image', Icon: FileImage, color: '#d93025' };
  if (m.startsWith('video/')) return { key: 'video', label: 'Video', Icon: FileVideo, color: '#d93025' };
  if (m.startsWith('audio/')) return { key: 'audio', label: 'Audio', Icon: FileAudio, color: '#e37400' };
  if (['xls', 'xlsx', 'csv', 'ods'].includes(e)) return { key: 'sheet', label: 'Spreadsheet', Icon: FileSpreadsheet, color: '#188038' };
  if (['ppt', 'pptx', 'odp'].includes(e)) return { key: 'slides', label: 'Presentation', Icon: Presentation, color: '#e37400' };
  if (['doc', 'docx', 'odt', 'rtf', 'txt', 'md'].includes(e)) return { key: 'doc', label: 'Document', Icon: FileText, color: '#1a73e8' };
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(e)) return { key: 'archive', label: 'Archive', Icon: FileArchive, color: '#5f6368' };
  if (['js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'html', 'css', 'json', 'sql'].includes(e)) return { key: 'code', label: 'Code', Icon: FileCode, color: '#5f6368' };
  return { key: 'file', label: 'File', Icon: File, color: '#5f6368' };
}

export function guessMime(file) {
  if (file.type) return file.type;
  const map = { pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json' };
  return map[ext(file.name)] || 'application/octet-stream';
}
