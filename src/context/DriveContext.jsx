import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, BUCKET } from '../lib/supabase';
import { uploadObject } from '../lib/upload';
import { UploadManager } from '../lib/UploadManager';
import { guessMime } from '../lib/format';
import { scoreItem, reasonFor } from '../lib/scoring';
import { useAuth } from './AuthContext';
import { HashIndex } from '../ds/HashIndex';
import { topK } from '../ds/MaxHeap';
import { FolderTree } from '../ds/FolderTree';
import { PermissionGraph } from '../ds/PermissionGraph';
import { NotificationList } from '../ds/NotificationList';
import { UndoManager } from '../ds/UndoManager';

const DriveCtx = createContext(null);
export const useDrive = () => useContext(DriveCtx);

const table = (t) => (t === 'file' ? 'files' : 'folders');
const parentCol = (t) => (t === 'file' ? 'folder_id' : 'parent_id');
const uuid = () => crypto.randomUUID();
const ok = ({ error }) => { if (error) throw error; };
export const STORAGE_QUOTA = 15 * 1024 ** 3;

export function DriveProvider({ children }) {
  const { user } = useAuth();
  const me = user.id;
  const [data, setData] = useState({ folders: [], files: [], perms: [], activity: [], profiles: [] });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [notifTick, setNotifTick] = useState(0);
  const notifs = useRef(new NotificationList());
  const undoMgr = useRef(new UndoManager(100));
  const uploader = useRef(null);
  const handlerRef = useRef(null);
  const loadRef = useRef(null);

  // ---------- loading ---------------------------------------------------
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [fo, fi, pe, ac, pr, no] = await Promise.all([
      supabase.from('folders').select('*'),
      supabase.from('files').select('*'),
      supabase.from('permissions').select('*'),
      supabase.from('activity').select('*').eq('user_id', me),
      supabase.from('profiles').select('*'),
      supabase.from('notifications').select('*').eq('user_id', me).order('seq', { ascending: true }).limit(200),
    ]);
    const failed = [fo, fi, pe, ac, pr, no].find((r) => r.error);
    if (failed) setToast({ message: `Couldn't load your Drive: ${failed.error.message}`, key: Date.now() });
    setData({
      folders: fo.data || [], files: fi.data || [], perms: pe.data || [], activity: ac.data || [], profiles: pr.data || [],
    });
    const list = new NotificationList();
    (no.data || []).forEach((n) => list.append(n));
    notifs.current = list;
    setNotifTick((t) => t + 1);
    setLoading(false);
  }, [me]);
  loadRef.current = load;

  useEffect(() => { load(); }, [load]);

  // realtime: new notifications and sharing changes appear without a refresh
  useEffect(() => {
    const ch = supabase.channel(`drive-${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me}` }, (p) => {
        notifs.current.append(p.new);
        setNotifTick((t) => t + 1);
        setToast({ message: p.new.message, key: Date.now() });
        loadRef.current(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permissions' }, () => loadRef.current(true))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [me]);

  // ---------- derived structures ---------------------------------------
  const fileIndex = useMemo(() => { const h = new HashIndex(); data.files.forEach((f) => h.set(f.id, f)); return h; }, [data.files]);
  const folderIndex = useMemo(() => { const h = new HashIndex(); data.folders.forEach((f) => h.set(f.id, f)); return h; }, [data.folders]);
  const tree = useMemo(() => new FolderTree(data.folders), [data.folders]);
  const profileById = useMemo(() => new Map(data.profiles.map((p) => [p.id, p])), [data.profiles]);
  const activityMap = useMemo(() => new Map(data.activity.map((a) => [`${a.object_type}:${a.object_id}`, a])), [data.activity]);

  const graph = useMemo(() => {
    const g = new PermissionGraph();
    data.folders.forEach((f) => {
      g.addEdge(f.owner_id, `folder:${f.id}`, 'owner');
      if (f.parent_id) g.setParent(`folder:${f.id}`, `folder:${f.parent_id}`);
    });
    data.files.forEach((f) => {
      g.addEdge(f.owner_id, `file:${f.id}`, 'owner');
      if (f.folder_id) g.setParent(`file:${f.id}`, `folder:${f.folder_id}`);
    });
    data.perms.forEach((p) => g.addEdge(p.subject_id, `${p.object_type}:${p.object_id}`, p.relation));
    return g;
  }, [data.folders, data.files, data.perms]);

  const allItems = useMemo(() => [
    ...data.folders.map((f) => ({ ...f, type: 'folder', parent: f.parent_id, key: `folder:${f.id}` })),
    ...data.files.map((f) => ({ ...f, type: 'file', parent: f.folder_id, key: `file:${f.id}` })),
  ], [data.folders, data.files]);

  const itemByKey = useMemo(() => new Map(allItems.map((i) => [i.key, i])), [allItems]);
  const permsFor = (item) => data.perms.filter((p) => p.object_type === item.type && p.object_id === item.id);

  const can = (item, need) => graph.hasAccess(me, item.key || `${item.type}:${item.id}`, need);
  const isOwner = (item) => item.owner_id === me;
  const isLive = (item) => !item.trashed_at && !tree.hasTrashedAncestor(item.parent);
  const nameOf = (uid) => (uid === me ? 'me' : profileById.get(uid)?.name || profileById.get(uid)?.email || 'Unknown');
  const profile = profileById.get(me);
  const storageUsed = useMemo(() => data.files.filter((f) => f.owner_id === me).reduce((s, f) => s + (f.size || 0), 0), [data.files, me]);

  // Suggested files / folders: score every live candidate, then pull the top K with a max-heap
  const suggestions = useMemo(() => {
    const live = allItems.filter(isLive);
    const files = live.filter((i) => i.type === 'file');
    const fileCands = files.map((f) => ({ id: f.key, score: scoreItem(f, activityMap.get(f.key)), data: f }));
    const byFolder = new Map();
    fileCands.forEach((c) => {
      if (!c.data.parent) return;
      if (!byFolder.has(c.data.parent)) byFolder.set(c.data.parent, []);
      byFolder.get(c.data.parent).push(c.score);
    });
    const folderCands = live.filter((i) => i.type === 'folder').map((f) => {
      const inner = (byFolder.get(f.id) || []).sort((a, b) => b - a).slice(0, 3).reduce((s, x) => s + x, 0);
      return { id: f.key, score: scoreItem(f, activityMap.get(f.key)) + 0.5 * inner, data: f };
    });
    const decorate = (c) => ({ ...c.data, score: c.score, reason: reasonFor(c.data, activityMap.get(c.data.key), me, nameOf(c.data.owner_id)) });
    return { files: topK(fileCands, 8).map(decorate), folders: topK(folderCands, 4).map(decorate) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allItems, activityMap, tree, profileById]);

  // ---------- feedback --------------------------------------------------
  const notify = (message, action) => setToast({ message, action, key: Date.now() });
  const guard = async (fn) => { try { return await fn(); } catch (e) { notify(e.message || 'Something went wrong'); return null; } };

  // ---------- undoable actions (Feature D) -------------------------------
  const perform = (label, doFn, undoFn) => guard(async () => {
    await undoMgr.current.perform({ label, do: doFn, undo: undoFn });
    await load(true);
    notify(label, { label: 'Undo', fn: undo });
  });
  async function undo() {
    await guard(async () => {
      const cmd = await undoMgr.current.undo();
      if (!cmd) return notify('Nothing to undo');
      await load(true);
      notify(`Undid: ${cmd.label}`, { label: 'Redo', fn: redo });
    });
  }
  async function redo() {
    await guard(async () => {
      const cmd = await undoMgr.current.redo();
      if (!cmd) return notify('Nothing to redo');
      await load(true);
      notify(`Redid: ${cmd.label}`, { label: 'Undo', fn: undo });
    });
  }
  const undoRef = useRef(); undoRef.current = { undo, redo };
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? undoRef.current.redo() : undoRef.current.undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); undoRef.current.redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const patch = async (item, values) => ok(await supabase.from(table(item.type)).update(values).eq('id', item.id));

  const createFolder = (name, parentId) => {
    const id = uuid();
    return perform(`Created folder "${name}"`,
      async () => ok(await supabase.from('folders').insert({ id, name, parent_id: parentId || null })),
      async () => ok(await supabase.from('folders').delete().eq('id', id)));
  };
  const renameItem = (item, name) => {
    if (!name.trim() || name === item.name) return;
    return perform(`Renamed to "${name}"`, () => patch(item, { name: name.trim() }), () => patch(item, { name: item.name }));
  };
  const moveItem = (item, targetId) => {
    const target = targetId || null;
    if (item.parent === target) return;
    if (item.type === 'folder' && !tree.canMove(item.id, target)) return notify("You can't move a folder into itself or one of its subfolders.");
    const col = parentCol(item.type);
    const dest = target ? tree.get(target)?.name : 'My Drive';
    return perform(`Moved "${item.name}" to "${dest}"`, () => patch(item, { [col]: target }), () => patch(item, { [col]: item.parent }));
  };
  const trashItem = (item) => perform(`Moved "${item.name}" to bin`,
    () => patch(item, { trashed_at: new Date().toISOString() }), () => patch(item, { trashed_at: null }));
  const restoreItem = (item) => perform(`Restored "${item.name}"`,
    () => patch(item, { trashed_at: null }), () => patch(item, { trashed_at: new Date().toISOString() }));
  const toggleStar = (item) => guard(async () => { await patch(item, { starred: !item.starred }); await load(true); });

  const removeStorage = async (files) => {
    const paths = files.map((f) => f.storage_path);
    for (let i = 0; i < paths.length; i += 100) await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
  };
  const deleteForever = (items) => guard(async () => {
    for (const item of [].concat(items)) {
      if (item.type === 'file') await removeStorage([item]);
      else {
        const ids = new Set([item.id, ...tree.descendants(item.id)]);
        await removeStorage(data.files.filter((f) => f.owner_id === me && ids.has(f.folder_id)));
      }
      ok(await supabase.from(table(item.type)).delete().eq('id', item.id));
    }
    await load(true);
    notify('Deleted forever');
  });

  // ---------- sharing (Feature A) ---------------------------------------
  const shareItem = async (item, email, relation) => {
    const { data: found, error } = await supabase.rpc('find_user_by_email', { p_email: email });
    if (error) return { error: error.message };
    if (!found?.length) return { error: `No Drive account found for ${email}` };
    const res = await supabase.from('permissions').upsert(
      { object_type: item.type, object_id: item.id, subject_id: found[0].id, relation },
      { onConflict: 'object_type,object_id,subject_id' });
    if (res.error) return { error: res.error.message };
    await load(true);
    return { ok: true };
  };
  const setRelation = (perm, relation) => guard(async () => { ok(await supabase.from('permissions').update({ relation }).eq('id', perm.id)); await load(true); });
  const removeAccess = (perm) => guard(async () => { ok(await supabase.from('permissions').delete().eq('id', perm.id)); await load(true); });

  // ---------- opening / files -------------------------------------------
  const touch = (item) => {
    supabase.rpc('touch_object', { p_type: item.type, p_id: item.id }).then(() => {});
    setData((d) => {
      const rest = d.activity.filter((a) => !(a.object_type === item.type && a.object_id === item.id));
      const prev = d.activity.find((a) => a.object_type === item.type && a.object_id === item.id);
      return { ...d, activity: [...rest, { user_id: me, object_type: item.type, object_id: item.id, open_count: (prev?.open_count || 0) + 1, last_opened: new Date().toISOString() }] };
    });
  };
  const signedUrl = async (file, download = false) => {
    const { data: s, error } = await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path, 3600, download ? { download: file.name } : undefined);
    if (error) throw error;
    return s.signedUrl;
  };
  const downloadFile = (file) => guard(async () => {
    const a = document.createElement('a');
    a.href = await signedUrl(file, true);
    a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
  });

  // ---------- uploads (Feature C) ---------------------------------------
  handlerRef.current = async (job, onProgress) => {
    const path = `${me}/${job.id}`;
    await uploadObject({ path, file: job.file, onProgress });
    const res = await supabase.from('files').insert({
      id: job.id, name: job.file.name, mime_type: guessMime(job.file), size: job.file.size, folder_id: job.parentId, storage_path: path,
    });
    if (res.error) { await supabase.storage.from(BUCKET).remove([path]); throw res.error; }
  };
  if (!uploader.current) {
    uploader.current = new UploadManager({ handler: (j, p) => handlerRef.current(j, p), onIdle: () => loadRef.current(true) });
  }
  // entries: [{ file, rel }] — rel "a/b/c.txt" recreates the folder structure a/b under parentId
  const uploadEntries = (entries, parentId = null) => guard(async () => {
    const made = new Map();
    for (const { file, rel } of entries) {
      let pid = parentId || null, path = '';
      for (const dir of rel.split('/').slice(0, -1)) {
        path += `/${dir}`;
        if (!made.has(path)) {
          const id = uuid();
          ok(await supabase.from('folders').insert({ id, name: dir, parent_id: pid }));
          made.set(path, id);
        }
        pid = made.get(path);
      }
      uploader.current.enqueue({ id: uuid(), file, name: file.name, size: file.size, parentId: pid, status: 'queued', progress: 0, attempts: 0 });
    }
    if (made.size) await load(true);
  });

  // ---------- notifications ---------------------------------------------
  const markNotificationRead = (id) => {
    if (notifs.current.markRead(id)) { setNotifTick((t) => t + 1); supabase.from('notifications').update({ is_read: true }).eq('id', id).then(() => {}); }
  };
  const markAllNotificationsRead = () => {
    notifs.current.markAllRead();
    setNotifTick((t) => t + 1);
    supabase.rpc('mark_all_read').then(() => {});
  };

  const value = {
    me, profile, loading, toast, setToast, notify,
    allItems, itemByKey, perms: data.perms, permsFor, tree, graph, fileIndex, folderIndex, profileById, activityMap, suggestions, storageUsed,
    can, isOwner, isLive, nameOf,
    createFolder, renameItem, moveItem, trashItem, restoreItem, toggleStar, deleteForever,
    shareItem, setRelation, removeAccess,
    touch, signedUrl, downloadFile, uploadEntries, uploader: uploader.current,
    undo, redo, refresh: () => load(true),
    notifications: notifs.current.newestFirst(), unreadCount: notifs.current.unread, notifTick,
    markNotificationRead, markAllNotificationsRead,
  };
  return <DriveCtx.Provider value={value}>{children}</DriveCtx.Provider>;
}
