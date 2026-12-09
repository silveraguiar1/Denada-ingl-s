// Relative /api/* client helper with Portuguese error handling for Vercel Serverless Functions

export async function postJsonApi<T>(path: string, body: unknown): Promise<T> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error(
      "Você está sem internet no momento. Reconecte-se para usar os recursos de IA."
    );
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Não foi possível conectar ao servidor. Verifique sua internet e tente novamente."
    );
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const serverError =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof (payload as { error?: unknown }).error === "string"
        ? (payload as { error: string }).error
        : null;

    if (serverError) {
      throw new Error(serverError);
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Chave GEMINI_API_KEY inválida ou não configurada nas variáveis de ambiente do servidor."
      );
    }
    if (res.status === 429) {
      throw new Error(
        "Limite temporário do nível gratuito da API Gemini atingido. Aguarde alguns segundos e tente novamente."
      );
    }
    if (res.status === 504 || res.status === 502) {
      throw new Error(
        "O servidor demorou para responder. Tente novamente em instantes."
      );
    }
    throw new Error("Erro ao processar a solicitação. Tente novamente.");
  }

  if (payload === null) {
    throw new Error("Resposta inválida do servidor. Tente novamente.");
  }

  return payload as T;
}
