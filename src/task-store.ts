import { Task, TaskStatus } from "./types";
import * as fs from "fs";
import * as path from "path";

const STORE_PATH = path.join(process.env.HOME || "/root", ".openclaw/a2a-tasks.json");
const CLEANUP_DAYS = 7;

class TaskStore {
  private tasks: Map<string, Task> = new Map();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const data: Task[] = JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
        for (const t of data) this.tasks.set(t.id, t);
      }
    } catch { /* start fresh */ }
  }

  private persist(): void {
    try {
      fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify([...this.tasks.values()], null, 2));
    } catch (e) {
      console.error("TaskStore persist error:", e);
    }
  }

  create(task: Task): Task {
    this.tasks.set(task.id, task);
    this.persist();
    return task;
  }

  get(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  list(status?: TaskStatus): Task[] {
    const all = [...this.tasks.values()];
    return status ? all.filter((t) => t.status === status) : all;
  }

  update(id: string, patch: Partial<Task>): Task | undefined {
    const t = this.tasks.get(id);
    if (!t) return undefined;
    Object.assign(t, patch, { updatedAt: new Date().toISOString() });
    this.persist();
    return t;
  }

  delete(id: string): boolean {
    const ok = this.tasks.delete(id);
    if (ok) this.persist();
    return ok;
  }

  /** Remove completed/failed tasks older than CLEANUP_DAYS */
  cleanup(): number {
    const cutoff = Date.now() - CLEANUP_DAYS * 86400_000;
    let removed = 0;
    for (const [id, t] of this.tasks) {
      if ((t.status === "completed" || t.status === "failed") && new Date(t.updatedAt).getTime() < cutoff) {
        this.tasks.delete(id);
        removed++;
      }
    }
    if (removed) this.persist();
    return removed;
  }
}

export const taskStore = new TaskStore();
