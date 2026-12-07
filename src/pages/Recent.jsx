import { useMemo } from 'react';
import { useDrive } from '../context/DriveContext';
import ItemBrowser from '../components/ItemBrowser';

export default function Recent() {
  const d = useDrive();
  const dateOf = (i) => d.activityMap.get(i.key)?.last_opened || i.modified_at;
  const items = useMemo(() => d.allItems
    .filter((i) => i.type === 'file' && d.isLive(i) && (i.owner_id === d.me || d.activityMap.has(i.key)))
    .sort((a, b) => +new Date(dateOf(b)) - +new Date(dateOf(a))).slice(0, 50), [d.allItems, d.activityMap, d.tree]);
  return <ItemBrowser items={items} dateOf={dateOf} dateLabel="Last opened" defaultSort={{ by: 'date', dir: -1 }}
    header={<h1 className="page-title">Recent</h1>} emptyTitle="No recent files" emptyHint="Files you open or edit will show up here." />;
}
