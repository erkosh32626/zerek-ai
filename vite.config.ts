import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { GoogleGenAI } from "@google/genai";
import path from "node:path";

function geminiApiServerMiddleware(apiKey: string): Plugin {
  const handleChat = async (req: any, res: any, next: any) => {
    if (req.url !== "/api/chat" || req.method !== "POST") return next();
    if (!apiKey) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "GEMINI_API_KEY missing in .env" }));
      return;
    }
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString();
    });
    req.on("end", async () => {
      try {
        const { systemInstruction, text, imageDataUrl } = JSON.parse(raw || "{}");
        const ai = new GoogleGenAI({ apiKey });
        const inputBlocks: any[] = [];
        if (
          imageDataUrl &&
          typeof imageDataUrl === "string" &&
          imageDataUrl.startsWith("data:image/")
        ) {
          const [header, b64] = imageDataUrl.split(",");
          const mimeType = header.match(/data:(.*);base64/)?.[1] || "image/png";
          inputBlocks.push({ type: "image", data: b64, mime_type: mimeType });
        }
        inputBlocks.push({ type: "text", text: text || "Осы тапсырманы тексеріп бер." });
        const models = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-4-hydrogen"];
        let outputText = "";
        let lastErr: any = null;
        for (const model of models) {
          try {
            const interaction = await ai.interactions.create(
              {
                model,
                system_instruction: systemInstruction || undefined,
                input: inputBlocks,
              },
              { retries: { strategy: "none" }, timeout_ms: 20000 }
            );
            if (interaction.output_text) {
              outputText = interaction.output_text;
              break;
            }
          } catch (e: any) {
            lastErr = e;
          }
        }
        if (!outputText) throw lastErr || new Error("Барлық модельдер бос емес");
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ text: outputText }));
      } catch (err: any) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: err?.message || "Gemini error" }));
      }
    });
  };
  return {
    name: "gemini-api-server-middleware",
    configureServer(server) {
      server.middlewares.use(handleChat);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleChat);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [
      react(),
      tailwindcss(),
      geminiApiServerMiddleware(env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || ""),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
    },
  };
});
