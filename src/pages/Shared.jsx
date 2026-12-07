import { useMemo } from 'react';
import { useDrive } from '../context/DriveContext';
import ItemBrowser from '../components/ItemBrowser';

export default function Shared() {
  const d = useDrive();
  const items = useMemo(() => d.perms
    .filter((p) => p.subject_id === d.me)
    .map((p) => d.itemByKey.get(`${p.object_type}:${p.object_id}`))
    .filter((i) => i && i.owner_id !== d.me && d.isLive(i)), [d.perms, d.itemByKey, d.tree]);
  return <ItemBrowser items={items} header={<h1 className="page-title">Shared with me</h1>} emptyTitle="No files have been shared with you"
    emptyHint="Files and folders that other people share with you will show up here." />;
}
