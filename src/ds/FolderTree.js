// Base layer: rooted folder tree. Each folder has one parent, so moving only changes one pointer.
//   resolve path O(h) · move with cycle check O(h) · children lookup O(1)
export class FolderTree {
  constructor(folders) {
    this.nodes = new Map(folders.map((f) => [f.id, f]));
    this.kids = new Map();
    for (const f of folders) {
      const key = f.parent_id && this.nodes.has(f.parent_id) ? f.parent_id : null;
      if (!this.kids.has(key)) this.kids.set(key, []);
      this.kids.get(key).push(f);
    }
  }
  get(id) { return this.nodes.get(id); }
  childrenOf(id) { return this.kids.get(id ?? null) || []; }

  // [root ... folder] following parent pointers (stops where the parent isn't visible to this user)
  pathTo(id) {
    const path = [];
    const seen = new Set();
    let cur = this.nodes.get(id);
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      path.unshift(cur);
      cur = cur.parent_id ? this.nodes.get(cur.parent_id) : undefined;
    }
    return path;
  }
  // A folder may not move into itself or any of its descendants: walk up from the target, O(h).
  canMove(id, targetId) {
    let cur = targetId;
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      if (cur === id) return false;
      seen.add(cur);
      cur = this.nodes.get(cur)?.parent_id;
    }
    return true;
  }
  descendants(id) {                                // ids of every folder below `id`
    const out = [];
    const stack = [id];
    while (stack.length) {
      for (const k of this.childrenOf(stack.pop())) { out.push(k.id); stack.push(k.id); }
    }
    return out;
  }
  hasTrashedAncestor(id) {                         // includes `id` itself
    let cur = id;
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const f = this.nodes.get(cur);
      if (!f) return false;
      if (f.trashed_at) return true;
      cur = f.parent_id;
    }
    return false;
  }
}
