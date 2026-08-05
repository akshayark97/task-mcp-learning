"use client";

import { useEffect, useState } from "react";

type Task = {
  id: string;
  title: string;
  description: string;
  done: boolean;
  createdAt: string;
  updatedAt: string;
};

type Stats = { total: number; done: number; open: number; completion: number };

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, done: 0, open: 0, completion: 0 });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [loading, setLoading] = useState(false);

  async function load() {
    const res = await fetch(`/api/tasks?status=${filter}`);
    const data = await res.json();
    setTasks(data.tasks);
    setStats(data.stats);
  }

  useEffect(() => {
    load();
    // light polling so changes made by the MCP server show up here
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });
    setTitle("");
    setDescription("");
    setLoading(false);
    load();
  }

  async function toggle(task: Task) {
    await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: !task.done }),
    });
    load();
  }

  async function remove(id: string) {
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Task Manager</h1>
        <p className="mt-1 text-sm text-gray-500">
          Backed by an MCP server — changes made by an AI client appear here live.
        </p>
      </header>

      {/* stats */}
      <div className="mb-8 grid grid-cols-4 gap-3">
        {[
          { label: "Total", value: stats.total },
          { label: "Open", value: stats.open },
          { label: "Done", value: stats.done },
          { label: "Complete", value: `${stats.completion}%` },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-black/10 p-4 text-center dark:border-white/15"
          >
            <div className="text-2xl font-semibold">{s.value}</div>
            <div className="text-xs uppercase tracking-wide text-gray-500">{s.label}</div>
          </div>
        ))}
      </div>

      {/* create form */}
      <form
        onSubmit={addTask}
        className="mb-8 space-y-3 rounded-xl border border-black/10 p-4 dark:border-white/15"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Task title"
          className="w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          rows={2}
          className="w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {loading ? "Adding…" : "Add task"}
        </button>
      </form>

      {/* filter */}
      <div className="mb-4 flex gap-2">
        {(["all", "open", "done"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-xs capitalize ${
              filter === f
                ? "bg-foreground text-background"
                : "border border-black/15 dark:border-white/20"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* list */}
      <ul className="space-y-2">
        {tasks.length === 0 && <li className="text-sm text-gray-500">No tasks yet.</li>}
        {tasks.map((task) => (
          <li
            key={task.id}
            className="flex items-start gap-3 rounded-xl border border-black/10 p-4 dark:border-white/15"
          >
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => toggle(task)}
              className="mt-1 h-4 w-4"
            />
            <div className="flex-1">
              <div className={`font-medium ${task.done ? "text-gray-400 line-through" : ""}`}>
                {task.title}
              </div>
              {task.description && (
                <div className="mt-0.5 text-sm text-gray-500">{task.description}</div>
              )}
            </div>
            <button onClick={() => remove(task.id)} className="text-xs text-red-500 hover:underline">
              delete
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
