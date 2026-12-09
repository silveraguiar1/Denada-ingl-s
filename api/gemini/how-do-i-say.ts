import {
  handleRouteError,
  jsonResponse,
  parseJsonBody,
  translateHowDoISay,
} from "../_lib/gemini.js";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await translateHowDoISay(body);
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("How do I say", err);
  }
}
