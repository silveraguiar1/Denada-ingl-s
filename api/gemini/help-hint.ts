import {
  generateHelpHint,
  handleRouteError,
  jsonResponse,
  parseJsonBody,
} from "../_lib/gemini.js";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await generateHelpHint(body);
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("Help hint", err);
  }
}
