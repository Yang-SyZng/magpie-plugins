export const marker = "_magpie_sharing_quota_hold";

export function isChatGPTProvider(provider) {
  return provider === "codex" || provider === "codex-plugin";
}

export function isTarget(model, options) {
  const group = String(options?.group ?? "daily-working-sharing").replace(/^group\//, "");
  return model === `group/${group}` || model === group;
}
