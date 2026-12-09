import {
  evaluateShadowing,
  handleRouteError,
  jsonResponse,
  parseJsonBody,
} from "../_lib/gemini.js";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await evaluateShadowing(body);
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("Shadowing evaluate", err);
  }
}
