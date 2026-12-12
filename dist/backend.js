// @bun
// src/backend.js
var prompts = new Map;
var ROLES = new Set(["system", "user", "assistant"]);
spindle.onFrontendMessage((p) => {
  if (!p || typeof p !== "object")
    return;
  if (p.type === "clear_all") {
    prompts.clear();
    return;
  }
  if (p.type !== "set_prompt" || typeof p.key !== "string" || !p.key)
    return;
  const text = typeof p.text === "string" ? p.text.slice(0, 20000) : "";
  if (!text) {
    prompts.delete(p.key);
    return;
  }
  prompts.set(p.key, {
    text,
    depth: Number.isFinite(p.depth) ? Math.max(0, Math.min(200, Math.floor(p.depth))) : 0,
    role: ROLES.has(p.role) ? p.role : "system"
  });
});
spindle.registerInterceptor(async (messages) => {
  if (!prompts.size || !Array.isArray(messages))
    return messages;
  const out = messages.slice();
  const items = [...prompts.values()].sort((a, b) => b.depth - a.depth);
  for (const it of items) {
    const idx = Math.max(0, out.length - it.depth);
    out.splice(idx, 0, { role: it.role, content: it.text });
  }
  return out;
}, 90);
