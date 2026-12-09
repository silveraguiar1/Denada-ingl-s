import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  createLiveEphemeralToken,
  evaluateShadowing,
  evaluateSrsResponse,
  evaluateTourDescription,
  formatGeminiError,
  generateConversationFeedback,
  generateHelpHint,
  generateShadowingPhrases,
  generateTtsAudio,
  translateHowDoISay,
} from "./api/_lib/gemini";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function expressHandler(
  fn: (body: Record<string, unknown>) => Promise<unknown>,
  label: string
) {
  return async (req: express.Request, res: express.Response) => {
    try {
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      const data = await fn(body);
      res.json(data);
    } catch (err) {
      console.error(`${label} error:`, err instanceof Error ? err.message : String(err));
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/live-token", expressHandler(createLiveEphemeralToken, "Live token"));
  app.get("/api/live-token", async (req, res) => {
    try {
      const data = await createLiveEphemeralToken({
        scenario: typeof req.query.scenario === "string" ? req.query.scenario : "first_night",
        accent: typeof req.query.accent === "string" ? req.query.accent : "american",
        personality:
          typeof req.query.personality === "string" ? req.query.personality : "polite",
        level: Number(req.query.level || "1"),
      });
      res.json(data);
    } catch (err) {
      console.error("Live token error:", err instanceof Error ? err.message : String(err));
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/gemini/tts", expressHandler(generateTtsAudio, "TTS"));
  app.post("/api/gemini/help-hint", expressHandler(generateHelpHint, "Help hint"));
  app.post(
    "/api/gemini/conversation-feedback",
    expressHandler(generateConversationFeedback, "Conversation feedback")
  );
  app.post(
    "/api/gemini/shadowing-phrases",
    expressHandler(generateShadowingPhrases, "Shadowing phrases")
  );
  app.post(
    "/api/gemini/shadowing-evaluate",
    expressHandler(evaluateShadowing, "Shadowing evaluate")
  );
  app.post("/api/gemini/srs-evaluate", expressHandler(evaluateSrsResponse, "SRS evaluate"));
  app.post("/api/gemini/how-do-i-say", expressHandler(translateHowDoISay, "How do I say"));
  app.post(
    "/api/gemini/tour-evaluate",
    expressHandler(evaluateTourDescription, "Tour evaluate")
  );

  if (process.env.NODE_ENV === "production" && fs.existsSync(path.join(__dirname, "dist"))) {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Denada English server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
