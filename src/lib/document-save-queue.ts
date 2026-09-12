export type DocumentSaveContext = { isCurrent: () => boolean };
type Work = (context: DocumentSaveContext) => Promise<void>;
type Entry = {
  generation: number;
  priority: number;
  work: Work;
  resolve: () => void;
  reject: (error: unknown) => void;
};

/** One in-flight write and one coalesced successor per editor. A document
 * switch invalidates UI results without pretending to cancel a committed PUT.
 * Jobs read the current code/file version when dispatched, after prior commits. */
export class DocumentSaveQueue {
  private generation = 0;
  private active = false;
  private activeGeneration?: number;
  private disposed = false;
  private queued?: Entry;

  get busy(): boolean { return this.active; }
  get currentBusy(): boolean { return this.active && !this.disposed && this.activeGeneration === this.generation; }

  activate(): void { this.disposed = false; }

  invalidate(): void {
    this.generation++;
    this.queued?.resolve();
    this.queued = undefined;
  }

  dispose(): void {
    this.disposed = true;
    this.invalidate();
  }

  enqueue(work: Work, priority = 0): Promise<void> {
    if (this.disposed) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const entry: Entry = { generation: this.generation, priority, work, resolve, reject };
      if (!this.active) { this.start(entry); return; }
      // A background autosave must not replace an explicit overwrite/save-copy
      // decision. The retained job still reads the latest source at dispatch.
      if (this.queued && this.queued.priority > priority) { resolve(); return; }
      this.queued?.resolve();
      this.queued = entry;
    });
  }

  private start(entry: Entry): void {
    this.active = true;
    this.activeGeneration = entry.generation;
    const isCurrent = () => !this.disposed && entry.generation === this.generation;
    void (async () => {
      try {
        if (isCurrent()) await entry.work({ isCurrent });
        entry.resolve();
      } catch (error) {
        entry.reject(error);
      } finally {
        this.active = false;
        this.activeGeneration = undefined;
        const next = this.queued;
        this.queued = undefined;
        if (next) this.start(next);
      }
    })();
  }
}
