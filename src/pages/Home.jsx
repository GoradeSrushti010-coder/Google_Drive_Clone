import { useMemo } from 'react';
import { useDrive } from '../context/DriveContext';
import SuggestedSection from '../components/SuggestedSection';
import ItemBrowser from '../components/ItemBrowser';

export default function Home() {
  const d = useDrive();
  const files = useMemo(() => d.allItems.filter((i) => i.type === 'file' && d.isLive(i)), [d.allItems, d.tree]);
  return (
    <div className="page">
      <h1 className="welcome">Welcome to Drive</h1>
      <SuggestedSection />
      <ItemBrowser items={files} uploadParent={null} defaultSort={{ by: 'date', dir: -1 }} header={<h2 className="section-title plain">All files</h2>}
        emptyTitle="Welcome to Drive" emptyHint='Use the "New" button to upload a file or create a folder, or drag files here.' />
    </div>
  );
}
