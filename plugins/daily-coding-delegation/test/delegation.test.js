import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../delegation.hooks.js";

const model = "group/daily-coding";
const heading = "## Daily Coding delegation";
const spawn = { type: "function", name: "spawn_agent", parameters: { type: "object" } };
const options = { protocol: "responses", kind: "", model, query: "实现一个配置导出功能" };

function request(overrides = {}) {
  return {
    model,
    instructions: "Original Codex instructions.\nSecond line.",
    input: [{ role: "user", content: [{ type: "input_text", text: options.query }] }],
    stream: true,
    tools: [spawn],
    tool_choice: "auto",
    ...overrides,
  };
}

test("appends instructions once and preserves the rest of the request", async () => {
  const original = request();
  const body = structuredClone(original);
  assert.equal(await onRequest(body, options), body);
  assert.ok(body.instructions.startsWith(`${original.instructions}\n\n${heading}`));
  assert.deepEqual({ ...body, instructions: original.instructions }, original);
  assert.equal(await onRequest(body, options), undefined);
  assert.equal(body.instructions.split(heading).length, 2);
});

test("supports a custom group and a namespaced spawn tool", async () => {
  const custom = "group/team-coding";
  const body = request({ model: custom, instructions: undefined, tools: [
    { type: "namespace", name: "multi_agent_v1", tools: [spawn] },
  ] });
  const ctx = { ...options, model: custom, options: { group: custom } };
  assert.equal(await onRequest(body, ctx), body);
  assert.ok(body.instructions.startsWith(heading));
});

test("recognizes Codex's flattened spawn tool name", async () => {
  const body = request({ tools: [{ ...spawn, name: "multi_agent_v1__spawn_agent" }] });
  assert.equal(await onRequest(body, options), body);
  assert.ok(body.instructions.includes(heading));
});

test("keeps other groups, subagents, and other protocols unchanged", async () => {
  for (const ctx of [
    { ...options, model: "group/daily-working" },
    { ...options, kind: "subagent" },
    { ...options, protocol: "chat" },
    { ...options, options: { group: "" } },
  ]) {
    const body = request({ model: ctx.model });
    const original = structuredClone(body);
    assert.equal(await onRequest(body, ctx), undefined);
    assert.deepEqual(body, original);
  }
});

test("respects manual modes and availability of the spawn tool", async () => {
  for (const tag of ["[实现]", "[设计]", "[评审]"]) {
    assert.equal(await onRequest(request(), { ...options, query: ` ${tag} 处理任务` }), undefined);
  }
  for (const body of [
    request({ tools: [] }),
    request({ tool_choice: "none" }),
    request({ tools: [{ type: "function", name: "some_spawn_agent" }] }),
    request({ instructions: ["Unexpected instructions format"] }),
  ]) {
    const original = structuredClone(body);
    assert.equal(await onRequest(body, options), undefined);
    assert.deepEqual(body, original);
  }
});
