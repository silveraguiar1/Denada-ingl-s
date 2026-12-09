import {
  createLiveEphemeralToken,
  handleRouteError,
  jsonResponse,
  parseJsonBody,
} from "./_lib/gemini.js";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const result = await createLiveEphemeralToken(body);
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("Live token", err);
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const result = await createLiveEphemeralToken({
      scenario: url.searchParams.get("scenario") || "first_night",
      accent: url.searchParams.get("accent") || "american",
      personality: url.searchParams.get("personality") || "polite",
      level: Number(url.searchParams.get("level") || "1"),
      speed: url.searchParams.get("speed") || undefined,
    });
    return jsonResponse(result);
  } catch (err) {
    return handleRouteError("Live token", err);
  }
}
