import { jsonResponse } from "./_lib/gemini";

export function GET() {
  return jsonResponse({ ok: true });
}
