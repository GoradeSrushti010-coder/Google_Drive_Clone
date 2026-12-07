import { Queue } from '../ds/Queue';

// Feature C: uploads run strictly in the order selected (FIFO). A failed job goes back to the
// tail for a bounded number of retries so one bad file can't block the rest. Enqueue is refused
// once `capacity` jobs are waiting (backpressure).
export class UploadManager {
  constructor({ handler, onIdle, maxRetries = 3, capacity = 500 }) {
    this.handler = handler;
    this.onIdle = onIdle;
    this.maxRetries = maxRetries;
    this.capacity = capacity;
    this.queue = new Queue();
    this.jobs = [];
    this.listeners = new Set();
    this.running = false;
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _emit() { const snap = this.jobs.map((j) => ({ ...j })); this.listeners.forEach((fn) => fn(snap)); }

  enqueue(job) {
    if (this.queue.size >= this.capacity) throw new Error('Upload queue is full. Wait for current uploads to finish.');
    this.jobs.push(job);
    this.queue.enqueue(job);
    this._emit();
    this._pump();
  }
  dismissFinished() {
    this.jobs = this.jobs.filter((j) => j.status === 'queued' || j.status === 'uploading');
    this._emit();
  }
  async _pump() {
    if (this.running) return;
    this.running = true;
    while (!this.queue.isEmpty) {
      const job = this.queue.dequeue();
      job.status = 'uploading';
      job.progress = 0;
      this._emit();
      try {
        await this.handler(job, (p) => { job.progress = p; this._emit(); });
        job.status = 'done';
        job.progress = 1;
      } catch (e) {
        job.attempts += 1;
        if (job.attempts < this.maxRetries) { job.status = 'queued'; this.queue.enqueue(job); }
        else { job.status = 'failed'; job.error = e.message; }
      }
      this._emit();
    }
    this.running = false;
    this.onIdle?.();
  }
}
