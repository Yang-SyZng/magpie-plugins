import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { marker } from "../policy.js";
import { onRequest as checkQuota, quotaDecision } from "../quota.hooks.js";
import { onAccount, onRequest as applyDecision } from "../quota.middleware.js";

const group = "group/daily-working-sharing";
const plus = { kind: "codex" };

function card(used, now = Date.now(), extra = {}) {
  return {
    provider: "codex",
    plan: "plus",
    alias: "Shared",
    readAt: new Date(now).toISOString(),
    windows: [
      { name: "5 hours", used, resetsAt: new Date(now + 60_000).toISOString() },
      { name: "7 days", used: 90 },
    ],
    ...extra,
  };
}

test("holds at 50%, uses only the 5-hour window, and reopens on a fresh reset", () => {
  const now = Date.now();
  assert.equal(quotaDecision([card(49, now)], {}, now), "available");
  assert.equal(quotaDecision([card(50, now)], {}, now), "hold");
  assert.equal(quotaDecision([card(90, now)], {}, now), "hold");
  assert.equal(quotaDecision([card(0, now)], {}, now), "available");
  assert.equal(quotaDecision([card(49, now)], { threshold: 40 }, now), "hold");
});

test("holds back when the relevant quota is stale, expired, or ambiguous", () => {
  const now = Date.now();
  const expired = card(50, now);
  expired.windows[0].resetsAt = new Date(now - 1).toISOString();
  const other = card(15, now, { alias: "Other" });
  assert.equal(quotaDecision([expired], {}, now), "unavailable");
  assert.equal(quotaDecision([card(5, now - 130_000)], {}, now), "unavailable");
  assert.equal(quotaDecision([card(5, now, { error: "timeout" })], {}, now), "unavailable");
  assert.equal(quotaDecision([card(50, now), other], {}, now), "unavailable");
  assert.equal(quotaDecision([card(50, now), other], { account: "Other" }, now), "available");
  assert.equal(quotaDecision(null, {}, now), "unavailable");
});

test("reads loopback quota and passes only a per-request hold to middleware", async (t) => {
  let used = 49;
  let healthy = true;
  const srv = createServer((request, response) => {
    assert.equal(request.url, "/v1/magpie/quotas");
    response.writeHead(healthy ? 200 : 503, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data: [card(used)] }));
  });
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  t.after(() => srv.close());
  const options = { gatewayPort: srv.address().port };

  async function route(model) {
    const body = { model, messages: [{ role: "user", content: "test fixture" }], [marker]: false };
    const checked = await checkQuota(body, { options });
    const ctx = { options, state: {} };
    const upstream = applyDecision(checked ?? body, ctx) ?? body;
    assert.deepEqual(upstream, { model, messages: [{ role: "user", content: "test fixture" }] });
    assert.equal(onAccount({ kind: "plugin" }, ctx), undefined);
    return onAccount(plus, ctx);
  }

  assert.equal(await route(group), undefined);
  used = 50;
  assert.deepEqual(await route(group), { skip: true });
  assert.equal(await route("group/daily-working"), undefined);
  healthy = false;
  assert.deepEqual(await route(group), { skip: true });
  healthy = true;
  used = 0;
  assert.equal(await route(group), undefined);
});
