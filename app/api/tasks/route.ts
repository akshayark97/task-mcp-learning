import { NextResponse } from "next/server";
import { createTask, listTasks, searchTasks, stats } from "@/lib/store";

// GET /api/tasks           -> all tasks + stats
// GET /api/tasks?q=foo     -> filtered by keyword
// GET /api/tasks?status=open
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = (searchParams.get("status") as "all" | "open" | "done") ?? "all";

  const tasks = q || status !== "all" ? searchTasks({ query: q, status }) : listTasks();
  return NextResponse.json({ tasks, stats: stats() });
}

// POST /api/tasks  { title, description? }
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (!body.title || typeof body.title !== "string") {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }
  const task = createTask({ title: body.title, description: body.description });
  return NextResponse.json(task, { status: 201 });
}
