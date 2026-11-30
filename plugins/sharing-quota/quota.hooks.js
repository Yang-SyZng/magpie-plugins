import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { isChatGPTProvider, isTarget, marker } from "./policy.js";

const requestTimeoutMs = 750;
const maxReadingAgeMs = 2 * 60_000;
const maxClockSkewMs = 5_000;

function isFresh(readAt, now) {
  const age = now - Date.parse(readAt);
  return age >= -maxClockSkewMs && age <= maxReadingAgeMs;
}

export function quotaDecision(cards, options = {}, now = Date.now()) {
  const threshold = options.threshold ?? 50;
  if (!Number.isFinite(threshold) || threshold < 1 || threshold > 100 || !Array.isArray(cards)) {
    return "unavailable";
  }

  const accounts = cards.filter((card) =>
    isChatGPTProvider(card?.provider) && /^plus$/i.test(card.plan ?? "") &&
    (!options.account || card.alias === options.account || card.user === options.account));
  if (accounts.length !== 1 || accounts[0].error || !isFresh(accounts[0].readAt, now)) {
    return "unavailable";
  }

  const window = accounts[0].windows?.find((entry) => entry.name === "5 hours");
  if (!Number.isFinite(window?.used) || window.used < 0) return "unavailable";

  // An unused window can have no reset time until the next request starts it.
  if (window.resetsAt ? !(Date.parse(window.resetsAt) > now) : window.used !== 0) {
    return "unavailable";
  }
  return window.used >= threshold ? "hold" : "available";
}

async function quotaPort(configuredPort) {
  if (configuredPort !== undefined) {
    if (!Number.isInteger(configuredPort) || configuredPort < 1 || configuredPort > 65535) {
      throw new Error("Invalid local gateway port");
    }
    return configuredPort;
  }

  const config = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "magpie");
  try {
    const { addr } = JSON.parse(await readFile(join(config, "gateway.json"), "utf8"));
    const match = /:(\d+)$/.exec(addr);
    if (match) return Number(match[1]);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  return 3425;
}

async function readDecision(options, signal) {
  const port = await quotaPort(options.gatewayPort);
  const timeout = AbortSignal.timeout(requestTimeoutMs);
  const response = await fetch(`http://127.0.0.1:${port}/v1/magpie/quotas`, {
    headers: { Authorization: "Bearer magpie" },
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) return "unavailable";
  return quotaDecision((await response.json()).data, options);
}

export async function onRequest(body, ctx) {
  if (!isTarget(body.model, ctx.options)) return;

  let decision;
  try {
    decision = await readDecision(ctx.options ?? {}, ctx.signal);
  } catch {
    decision = "unavailable";
  }

  ctx.report?.(
    decision === "available" ? "ready" : decision === "hold" ? "skipped" : "unavailable",
    0,
  );
  // Carry only the decision to the separate middleware runtime for this request.
  body[marker] = decision !== "available";
  return body;
}
