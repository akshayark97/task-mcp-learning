import { NextResponse } from "next/server";
import { deleteTask, getTask, updateTask } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/tasks/:id
export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const task = getTask(id);
  if (!task) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(task);
}

// PATCH /api/tasks/:id  { title?, description?, done? }
export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const task = updateTask(id, {
    title: body.title,
    description: body.description,
    done: body.done,
  });
  if (!task) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(task);
}

// DELETE /api/tasks/:id
export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const ok = deleteTask(id);
  if (!ok) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
