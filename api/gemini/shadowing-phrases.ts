import {
  generateShadowingPhrases,
  handleRouteError,
  jsonResponse,
  parseJsonBody,
} from "../_lib/gemini";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await generateShadowingPhrases(body);
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("Shadowing phrases", err);
  }
}
