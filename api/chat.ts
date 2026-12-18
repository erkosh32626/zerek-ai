import { GoogleGenAI } from "@google/genai";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "GEMINI_API_KEY серверде бапталмаған" }));
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const { systemInstruction, text, imageDataUrl } = body || {};

    const ai = new GoogleGenAI({ apiKey });
    const inputBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; data: string; mime_type: string }
    > = [];

    if (imageDataUrl && typeof imageDataUrl === "string" && imageDataUrl.startsWith("data:image/")) {
      const [header, b64] = imageDataUrl.split(",");
      const mimeType = header.match(/data:(.*);base64/)?.[1] || "image/png";
      inputBlocks.push({ type: "image", data: b64, mime_type: mimeType });
    }

    inputBlocks.push({
      type: "text",
      text: text || "Осы математикалық тапсырманы қадамдап тексеріп бер.",
    });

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

    if (!outputText) {
      throw lastErr || new Error("Gemini модельдері жауап бермеді");
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ text: outputText }));
  } catch (err: any) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: err?.message || "Gemini API қатесі" }));
  }
}
