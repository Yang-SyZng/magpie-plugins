import { isChatGPTProvider, isTarget, marker } from "./policy.js";

export function onRequest(body, ctx) {
  if (!Object.prototype.hasOwnProperty.call(body, marker)) return;

  ctx.state.holdChatGPT = isTarget(body.model, ctx.options) && body[marker] === true;
  delete body[marker];
  return body;
}

export function onAccount(account, ctx) {
  if (ctx.state.holdChatGPT && (account.kind === "codex" || isChatGPTProvider(account.provider))) {
    return { skip: true };
  }
}
