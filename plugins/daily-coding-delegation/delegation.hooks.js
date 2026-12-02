const heading = "## Daily Coding delegation";
const delegation = `${heading}
Apply this workflow when it is consistent with the user's request, project instructions, and client permissions.
- For an implementation task, scope the change and decide whether it has independently verifiable coding or testing work worth delegating. Keep quick answers, small edits, design-only requests, and review-only requests in the main conversation.
- When delegation fits, use the available spawn_agent tool to start one implementation subagent. Give it clear boundaries and acceptance checks. Let it inherit the active model and routing group; omit model, reasoning, and specialized agent overrides so that the group's subagent rule selects the provider. Ask it to implement the assigned change, run relevant checks, and report the affected files and results.
- Keep requirements, design decisions, interface changes, and final review with the main agent. Avoid overlapping edits while the worker runs. Inspect the diff and verify the result before replying. If the worker needs to expand the scope, decide how to proceed yourself.
- If the user asks to work directly, or delegation is unavailable, continue directly.`;

const manualMode = /^\s*\[(?:设计|评审|实现)\]/u;
const spawnToolNames = new Set(["spawn_agent", "multi_agent_v1__spawn_agent"]);

function hasSpawnTool(tools) {
  return Array.isArray(tools) && tools.some((tool) =>
    (tool?.type === "function" && spawnToolNames.has(tool.name)) ||
    (tool?.type === "namespace" && hasSpawnTool(tool.tools)));
}

export async function onRequest(body, ctx) {
  const group = ctx.options?.group ?? "daily-coding";
  if (typeof group !== "string" || !group.trim()) return;
  const model = `group/${group.trim().replace(/^group\//u, "")}`;
  if (ctx.protocol !== "responses" || ctx.kind !== "" || ctx.model !== model || body.model !== model) return;
  if (manualMode.test(ctx.query ?? "") || body.tool_choice === "none" || !hasSpawnTool(body.tools)) return;

  const instructions = body.instructions ?? "";
  if (typeof instructions !== "string" || instructions.split("\n").includes(heading)) return;
  body.instructions = instructions ? `${instructions}\n\n${delegation}` : delegation;
  return body;
}
