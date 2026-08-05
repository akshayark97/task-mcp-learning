/**
 * Quick end-to-end smoke test of the MCP server using the official SDK Client
 * over an in-process stdio transport. Run with: npx tsx mcp-server/smoke-test.ts
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function main() {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "mcp-server/server.ts"],
  });
  const client = new Client({ name: "smoke-test", version: "1.0.0" });
  await client.connect(transport);

  console.log("\n== TOOLS ==");
  const tools = await client.listTools();
  console.log(tools.tools.map((t) => t.name).join(", "));

  console.log("\n== RESOURCES ==");
  const resources = await client.listResources();
  console.log(resources.resources.map((r) => r.uri).join(", "));

  console.log("\n== RESOURCE TEMPLATES ==");
  const templates = await client.listResourceTemplates();
  console.log(templates.resourceTemplates.map((r) => r.uriTemplate).join(", "));

  console.log("\n== PROMPTS ==");
  const prompts = await client.listPrompts();
  console.log(prompts.prompts.map((p) => p.name).join(", "));

  console.log("\n== CALL create_task ==");
  const created = await client.callTool({
    name: "create_task",
    arguments: { title: "Smoke test task", description: "created by smoke-test.ts" },
  });
  console.log((created.content as { text: string }[])[0].text);

  const textOf = (c: unknown) => String((c as { text?: unknown }).text ?? "");

  console.log("\n== READ tasks://all ==");
  const all = await client.readResource({ uri: "tasks://all" });
  console.log(textOf(all.contents[0]));

  console.log("\n== READ tasks://stats ==");
  const stats = await client.readResource({ uri: "tasks://stats" });
  console.log(textOf(stats.contents[0]));

  console.log("\n== GET PROMPT summarize_tasks ==");
  const prompt = await client.getPrompt({
    name: "summarize_tasks",
    arguments: { tone: "concise" },
  });
  console.log("messages:", prompt.messages.length, "| role:", prompt.messages[0].role);

  await client.close();
  console.log("\n✅ smoke test passed");
}

main().catch((e) => {
  console.error("❌ smoke test failed:", e);
  process.exit(1);
});
