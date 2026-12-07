// Feature D: undo and redo stacks holding command objects { label, do(), undo() }.
// History is capped at N entries using a ring buffer so dropping the oldest is O(1).
export class RingStack {
  constructor(capacity = 100) {
    this.cap = capacity;
    this.buf = new Array(capacity);
    this.start = 0;
    this.size = 0;
  }
  push(x) {
    if (this.size === this.cap) {                  // full: discard the oldest entry
      this.buf[this.start] = undefined;
      this.start = (this.start + 1) % this.cap;
      this.size--;
    }
    this.buf[(this.start + this.size) % this.cap] = x;
    this.size++;
  }
  pop() {
    if (!this.size) return undefined;
    const i = (this.start + this.size - 1) % this.cap;
    const x = this.buf[i];
    this.buf[i] = undefined;
    this.size--;
    return x;
  }
  clear() { this.buf = new Array(this.cap); this.start = 0; this.size = 0; }
}

export class UndoManager {
  constructor(limit = 100) { this.undoStack = new RingStack(limit); this.redoStack = new RingStack(limit); }
  get canUndo() { return this.undoStack.size > 0; }
  get canRedo() { return this.redoStack.size > 0; }

  async perform(cmd) {                             // Algorithm 3
    await cmd.do();
    this.undoStack.push(cmd);
    this.redoStack.clear();
  }
  async undo() {
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    await cmd.undo();
    this.redoStack.push(cmd);
    return cmd;
  }
  async redo() {
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    await cmd.do();
    this.undoStack.push(cmd);
    return cmd;
  }
}
