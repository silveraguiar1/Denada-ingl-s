import {
  evaluateSrsResponse,
  handleRouteError,
  jsonResponse,
  parseJsonBody,
} from "../_lib/gemini.js";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await evaluateSrsResponse(body);
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("SRS evaluate", err);
  }
}
