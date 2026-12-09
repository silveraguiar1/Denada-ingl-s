import { jsonResponse } from "./_lib/gemini.js";

export function GET() {
  return jsonResponse({ ok: true });
}
