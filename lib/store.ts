import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Shared task store.
 *
 * Persists to a JSON file on disk so that BOTH runtimes see the same data:
 *   - the standalone MCP server process (mcp-server/server.ts)
 *   - the Next.js web app / API routes
 *
 * It is intentionally tiny (no DB) to keep the example focused on MCP.
 */

export type Task = {
  id: string;
  title: string;
  description: string;
  done: boolean;
  createdAt: string;
  updatedAt: string;
};

const DATA_FILE = join(process.cwd(), "data", "tasks.json");

function ensureFile(): void {
  const dir = dirname(DATA_FILE);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  if (!existsSync(DATA_FILE)) writeFileSync(DATA_FILE, "[]", "utf8");
}

function readAll(): Task[] {
  ensureFile();
  try {
    return JSON.parse(readFileSync(DATA_FILE, "utf8")) as Task[];
  } catch {
    return [];
  }
}

function writeAll(tasks: Task[]): void {
  ensureFile();
  writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2), "utf8");
}

export function listTasks(): Task[] {
  return readAll();
}

export function getTask(id: string): Task | undefined {
  return readAll().find((t) => t.id === id);
}

export function searchTasks(opts: { query?: string; status?: "all" | "done" | "open" }): Task[] {
  const { query, status = "all" } = opts;
  return readAll().filter((t) => {
    const matchesStatus =
      status === "all" ? true : status === "done" ? t.done : !t.done;
    const q = query?.trim().toLowerCase();
    const matchesQuery = !q
      ? true
      : t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
}

export function createTask(input: { title: string; description?: string }): Task {
  const now = new Date().toISOString();
  const task: Task = {
    id: randomUUID(),
    title: input.title,
    description: input.description ?? "",
    done: false,
    createdAt: now,
    updatedAt: now,
  };
  const tasks = readAll();
  tasks.push(task);
  writeAll(tasks);
  return task;
}

export function updateTask(
  id: string,
  patch: Partial<Pick<Task, "title" | "description" | "done">>,
): Task | undefined {
  const tasks = readAll();
  const task = tasks.find((t) => t.id === id);
  if (!task) return undefined;
  if (patch.title !== undefined) task.title = patch.title;
  if (patch.description !== undefined) task.description = patch.description;
  if (patch.done !== undefined) task.done = patch.done;
  task.updatedAt = new Date().toISOString();
  writeAll(tasks);
  return task;
}

export function deleteTask(id: string): boolean {
  const tasks = readAll();
  const next = tasks.filter((t) => t.id !== id);
  if (next.length === tasks.length) return false;
  writeAll(next);
  return true;
}

export function stats(): { total: number; done: number; open: number; completion: number } {
  const tasks = readAll();
  const done = tasks.filter((t) => t.done).length;
  const total = tasks.length;
  return {
    total,
    done,
    open: total - done,
    completion: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}
