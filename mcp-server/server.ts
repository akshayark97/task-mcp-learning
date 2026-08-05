#!/usr/bin/env node
/**
 * Task Manager — MCP Server
 * ==========================
 * A minimal but complete Model Context Protocol server that demonstrates the
 * four core MCP building blocks:
 *
 *   1. RESOURCES  — read-only data the model/client can fetch (tasks, stats)
 *   2. TOOLS      — actions the model can invoke (create/update/complete/...)
 *   3. PROMPTS    — reusable, parameterized prompt templates
 *   4. TRANSPORT  — how the client talks to us (here: stdio, Claude-Desktop ready)
 *
 * Data is read/written through the shared file-backed store in ../lib/store.ts,
 * so anything the model does here is instantly visible in the Next.js web UI.
 */

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  searchTasks,
  stats,
  updateTask,
} from "../lib/store.js";

const server = new McpServer({
  name: "task-manager",
  version: "1.0.0",
});

/* ------------------------------------------------------------------ *
 * 1. RESOURCES
 * ------------------------------------------------------------------ */

// Static resource: the full task list.
server.registerResource(
  "all-tasks",
  "tasks://all",
  {
    title: "All Tasks",
    description: "The complete list of tasks as JSON.",
    mimeType: "application/json",
  },
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(listTasks(), null, 2),
      },
    ],
  }),
);

// Static resource: aggregate stats.
server.registerResource(
  "task-stats",
  "tasks://stats",
  {
    title: "Task Statistics",
    description: "Totals and completion percentage across all tasks.",
    mimeType: "application/json",
  },
  async (uri) => ({
    contents: [
      { uri: uri.href, mimeType: "application/json", text: JSON.stringify(stats(), null, 2) },
    ],
  }),
);

// Dynamic resource (templated): a single task by id, e.g. tasks://<uuid>
server.registerResource(
  "task-by-id",
  new ResourceTemplate("tasks://{id}", { list: undefined }),
  {
    title: "Task by ID",
    description: "Fetch a single task's details by its id.",
    mimeType: "application/json",
  },
  async (uri, { id }) => {
    const task = getTask(String(id));
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: task ? JSON.stringify(task, null, 2) : `No task found with id "${id}".`,
        },
      ],
    };
  },
);

/* ------------------------------------------------------------------ *
 * 2. TOOLS
 * ------------------------------------------------------------------ */

server.registerTool(
  "create_task",
  {
    title: "Create Task",
    description: "Create a new task with a title and optional description.",
    inputSchema: {
      title: z.string().min(1).describe("Short title of the task"),
      description: z.string().optional().describe("Optional longer description"),
    },
  },
  async ({ title, description }) => {
    const task = createTask({ title, description });
    return {
      content: [{ type: "text", text: `Created task ${task.id}: "${task.title}"` }],
    };
  },
);

server.registerTool(
  "update_task",
  {
    title: "Update Task",
    description: "Update a task's title and/or description.",
    inputSchema: {
      id: z.string().describe("The task id"),
      title: z.string().optional(),
      description: z.string().optional(),
    },
  },
  async ({ id, title, description }) => {
    const task = updateTask(id, { title, description });
    return {
      content: [
        {
          type: "text",
          text: task ? `Updated task ${task.id}.` : `No task found with id "${id}".`,
        },
      ],
      isError: !task,
    };
  },
);

server.registerTool(
  "complete_task",
  {
    title: "Complete Task",
    description: "Mark a task as done (or reopen it with done=false).",
    inputSchema: {
      id: z.string().describe("The task id"),
      done: z.boolean().default(true).describe("true = done, false = reopen"),
    },
  },
  async ({ id, done }) => {
    const task = updateTask(id, { done });
    return {
      content: [
        {
          type: "text",
          text: task
            ? `Task ${task.id} marked ${task.done ? "done ✅" : "open ⭕"}.`
            : `No task found with id "${id}".`,
        },
      ],
      isError: !task,
    };
  },
);

server.registerTool(
  "delete_task",
  {
    title: "Delete Task",
    description: "Permanently delete a task by id.",
    inputSchema: { id: z.string().describe("The task id") },
  },
  async ({ id }) => {
    const ok = deleteTask(id);
    return {
      content: [{ type: "text", text: ok ? `Deleted task ${id}.` : `No task found with id "${id}".` }],
      isError: !ok,
    };
  },
);

server.registerTool(
  "search_tasks",
  {
    title: "Search Tasks",
    description: "Search tasks by keyword and/or status.",
    inputSchema: {
      query: z.string().optional().describe("Keyword to match in title/description"),
      status: z.enum(["all", "open", "done"]).default("all"),
    },
  },
  async ({ query, status }) => {
    const results = searchTasks({ query, status });
    return {
      content: [
        {
          type: "text",
          text:
            results.length === 0
              ? "No matching tasks."
              : results.map((t) => `${t.done ? "✅" : "⭕"} [${t.id}] ${t.title}`).join("\n"),
        },
      ],
    };
  },
);

/* ------------------------------------------------------------------ *
 * 3. PROMPTS
 * ------------------------------------------------------------------ */

server.registerPrompt(
  "summarize_tasks",
  {
    title: "Summarize Tasks",
    description: "Produce a friendly, plain-language summary of the current tasks.",
    argsSchema: {
      tone: z.enum(["concise", "detailed"]).default("concise"),
    },
  },
  ({ tone }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text:
            `Here are my current tasks as JSON:\n\n${JSON.stringify(listTasks(), null, 2)}\n\n` +
            `Please give me a ${tone} summary: what's done, what's still open, ` +
            `and anything that looks important. Use the "tasks://stats" resource if helpful.`,
        },
      },
    ],
  }),
);

server.registerPrompt(
  "daily_plan",
  {
    title: "Daily Plan",
    description: "Turn the open tasks into a prioritized plan for the day.",
    argsSchema: {
      hours: z.string().default("8").describe("Hours available today"),
    },
  },
  ({ hours }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text:
            `I have about ${hours} hours available today. Based on these open tasks:\n\n` +
            `${JSON.stringify(searchTasks({ status: "open" }), null, 2)}\n\n` +
            `Build a realistic, prioritized plan. Group by priority, estimate effort, ` +
            `and flag anything that should be deferred.`,
        },
      },
    ],
  }),
);

/* ------------------------------------------------------------------ *
 * 4. TRANSPORT — connect over stdio (works with Claude Desktop, etc.)
 * ------------------------------------------------------------------ */

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // NOTE: never write to stdout here — stdio is the JSON-RPC channel.
  console.error("task-manager MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting MCP server:", err);
  process.exit(1);
});
