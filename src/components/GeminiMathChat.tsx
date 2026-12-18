import React, { useEffect, useRef, useState } from "react";
import Tesseract from "tesseract.js";
import {
  callBackendGemini,
  ChatMessage,
  ChatThread,
  saveChatThreads,
} from "../classroomStore";
import { createDemoNotebookImage, ErrorCategoryKey } from "../curriculum";
import { analyzeMathSubmission, PortalRole, StepVerdict } from "../mathEngine";
import { IconCamera, IconPaperclip, IconSend } from "./Icons";
import { PetCreatureSVG } from "./LivingMathPet";

interface Props {
  role: PortalRole;
  userId: string;
  displayName: string;
  threads: ChatThread[];
  activeThreadId: string;
  onThreadsChange: (next: ChatThread[], nextActiveId: string) => void;
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
  onErrorRecorded?: (cat: ErrorCategoryKey) => void;
}

const DEMO_NOTEBOOK_TEXT = [
  "x² - 5x - 6 = 0",
  "a = 1, b = -5, c = -6",
  "D = (-5)² - 4·1·6 = 25 - 24 = 1",
  "x₁ = (5 + 1)/2 = 3",
  "x₂ = (5 - 1)/2 = 2",
].join("\n");

/** Clean raw LaTeX ($...$, \cdot, \frac, x^2) and Markdown (**bold**, * bullet) into readable Kazakh text */
function cleanMathInline(raw: string): string {
  return raw
    .replace(/\$\$/g, "")
    .replace(/\$/g, "")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\neq/g, "≠")
    .replace(/\\leq?/g, "≤")
    .replace(/\\geq?/g, "≥")
    .replace(/\\Rightarrow/g, "⇒")
    .replace(/\\rightarrow/g, "→")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\^2\b/g, "²")
    .replace(/\^3\b/g, "³")
    .replace(/_1\b/g, "₁")
    .replace(/_2\b/g, "₂")
    .replace(/^\s*[*]\s+/gm, "• ");
}

function renderCleanMathText(raw: string): React.ReactNode {
  const s = cleanMathInline(raw.replace(/<<<STEPS>>>[\s\S]*?(?:<<<END_STEPS>>>|$)/g, "").trim());
  const parts = s.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseAiStepsBlock(rawText: string): { cleanText: string; steps: StepVerdict[] } {
  const match = rawText.match(/<<<STEPS>>>([\s\S]*?)(?:<<<END_STEPS>>>|$)/);
  if (!match) {
    return { cleanText: rawText.trim(), steps: [] };
  }
  const cleanText = rawText.replace(/<<<STEPS>>>[\s\S]*?(?:<<<END_STEPS>>>|$)/g, "").trim();
  let jsonBody = match[1]
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const arrStart = jsonBody.indexOf("[");
  const arrEnd = jsonBody.lastIndexOf("]");
  if (arrStart >= 0 && arrEnd > arrStart) {
    jsonBody = jsonBody.slice(arrStart, arrEnd + 1);
  }
  try {
    const parsed = JSON.parse(jsonBody);
    if (!Array.isArray(parsed)) return { cleanText, steps: [] };
    const steps: StepVerdict[] = parsed
      .filter((item) => item && typeof item.raw === "string")
      .map((item, idx) => {
        const st =
          item.status === "error" || item.status === "cascade" || item.status === "ok"
            ? item.status
            : "info";
        return {
          index: idx,
          raw: cleanMathInline(String(item.raw).trim()),
          status: st,
          note: cleanMathInline(String(item.note || "").trim()),
        };
      });
    return { cleanText, steps };
  } catch {
    return { cleanText, steps: [] };
  }
}

export function GeminiMathChat({
  role,
  userId,
  displayName,
  threads,
  activeThreadId,
  onThreadsChange,
  initialPrompt,
  onClearInitialPrompt,
  onErrorRecorded,
}: Props) {
  const [input, setInput] = useState<string>("");
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedName, setAttachedName] = useState<string>("");
  const [isDemoPhoto, setIsDemoPhoto] = useState<boolean>(false);
  const [busyStatus, setBusyStatus] = useState<string>("");

  const [petEye, setPetEye] = useState({ x: 0, y: 0 });
  const [petBlink, setPetBlink] = useState(false);

  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threads, activeThreadId, busyStatus]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      setPetEye({
        x: (e.clientX / window.innerWidth - 0.5) * 4.2,
        y: (e.clientY / window.innerHeight - 0.5) * 4.2,
      });
    };
    const blinkId = window.setInterval(() => {
      setPetBlink(true);
      window.setTimeout(() => setPetBlink(false), 140);
    }, 4200);
    window.addEventListener("mousemove", onMove);
    return () => {
      window.removeEventListener("mousemove", onMove);
      clearInterval(blinkId);
    };
  }, []);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  function compressImageDataUrl(rawUrl: string): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachedName(file.name);
    setIsDemoPhoto(false);
    if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|heic|heif)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = async () => {
        const compressed = await compressImageDataUrl(String(reader.result));
        setAttachedImage(compressed);
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const snippet = String(reader.result).slice(0, 900);
        setInput((prev) => (prev ? `${prev}\n${snippet}` : snippet));
      };
      reader.readAsText(file);
    }
    e.target.value = "";
  }

  async function openCamera() {
    setCameraError("");
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      setCameraError(
        "Камераға рұқсат берілмеді немесе веб-камера жоқ. Файл жүктеу батырмасын қолданыңыз."
      );
    }
  }

  function closeCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  }

  function capturePhoto() {
    if (!videoRef.current) return;
    const v = videoRef.current;
    let w = v.videoWidth || 640;
    let h = v.videoHeight || 480;
    const maxDim = 1400;
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(v, 0, 0, w, h);
      setAttachedImage(canvas.toDataURL("image/jpeg", 0.82));
      setAttachedName("Камера_тапсырмасы.jpg");
      setIsDemoPhoto(false);
    }
    closeCamera();
  }

  function attachDemoNotebook() {
    const dataUrl = createDemoNotebookImage(role);
    setAttachedImage(dataUrl);
    setAttachedName("Үлгі_дәптер_беті.png");
    setIsDemoPhoto(true);
    setInput("");
    if (cameraOpen) closeCamera();
  }

  async function sendMessage(overrideText?: string) {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend && !attachedImage) return;

    const currentImg = attachedImage;
    const currentFile = attachedName;
    const currentIsDemo = isDemoPhoto;

    const userMsg: ChatMessage = {
      id: "m_" + Date.now(),
      sender: "user",
      text:
        textToSend ||
        (currentIsDemo
          ? "Дәптер үлгісін тексерші"
          : `Суретті тексеру (${currentFile || "фото"})`),
      imageUrl: currentImg || undefined,
      fileName: currentFile || undefined,
      timestamp: new Date().toLocaleTimeString("kk-KZ", { hour: "2-digit", minute: "2-digit" }),
    };

    setInput("");
    setAttachedImage(null);
    setAttachedName("");
    setIsDemoPhoto(false);
    setBusyStatus("Zerek (Зерек) талдап жатыр...");

    try {
      let targetThreadId = activeThreadId;
      let updatedThreads: ChatThread[];

      if (!targetThreadId) {
        targetThreadId = "th_" + Date.now();
        const newThread: ChatThread = {
          id: targetThreadId,
          title: (textToSend || currentFile || "Математикалық талдау").slice(0, 28),
          role,
          updatedAt: "Жаңа ғана",
          messages: [userMsg],
        };
        updatedThreads = [newThread, ...threads];
      } else {
        updatedThreads = threads.map((t) =>
          t.id === targetThreadId
            ? { ...t, updatedAt: "Жаңа ғана", messages: [...t.messages, userMsg] }
            : t
        );
      }
      onThreadsChange(updatedThreads, targetThreadId);

      const casCheck = textToSend ? analyzeMathSubmission(textToSend, role) : null;
      const casAnchor =
        casCheck && casCheck.recognized
          ? role === "student"
            ? `\n\n[ІШКІ CAS АНЫҚТАМАСЫ — ТЕК ІШКІ ТЕКСЕРУ ҮШІН, ОҚУШЫҒА СОҢҒЫ ЖАУАПТЫ БІРДЕН АЙТПА: ${casCheck.summaryText} | Ішкі эталон жауап (ЖАРИЯЛАМА): ${casCheck.correctAnswerText}]`
            : `\n\n[Ішкі CAS тексеру дерегі: ${casCheck.summaryText} | Дәл жауабы: ${casCheck.correctAnswerText}]`
          : "";

      const stepsRule = [
        "5. Егер оқушы өз шешімінің қадамдарын (мәтінмен немесе дәптер фотосымен — мысалы, квадрат теңдеу, сызықтық теңдеу т.б.) жіберсе, жауабыңның ЕҢ СОҢЫНДА оқушы жазған барлық қадамды дәл мына JSON блокпен қос (бұл жасыл/қызыл/сары визуалды карточка болып шығады; ішінде соңғы дұрыс сандық жауапты ЖАЗБА):",
        "<<<STEPS>>>",
        '[{"raw":"оқушының 1-қадамы","status":"ok","note":"Бастапқы теңдеу немесе дұрыс қадам."},{"raw":"қате кеткен қадам","status":"error","note":"БАСТАПҚЫ ҚАТЕ: қатенің нақты себебі."},{"raw":"кейінгі қадам","status":"cascade","note":"Алдыңғы қатенің каскадты салдары."}]',
        "<<<END_STEPS>>>",
        "status мәндері тек: ok (дұрыс — жасыл), error (қате кеткен қадам — ҚЫЗЫЛ), cascade (алдыңғы қатенің салдары — сары). Егер оқушы шешім емес, тек жаңа бос есеп сұраса, <<<STEPS>>> блогын ҚОСПА.",
      ].join("\n");

      const sys =
        role === "teacher"
          ? [
              "Сен математика мұғалімінің ЖИ көмекшісісің («Zerek AI», персонаж аты — Зерек).",
              "ҚАТАҢ ЕРЕЖЕЛЕР (БҰЗБАУ МІНДЕТТІ):",
              "1. Дайын толық шешімді және соңғы сандық жауапты бірден ашып жазба.",
              "2. Жауабыңда МІНДЕТТІ ТҮРДЕ дәл мына 4 бөлім болсын:",
              "   - **Ньюман сатысы:** (Оқу / Түсіну / Түрлендіру / Есептеу (Процесс дағдылары) / Кодтау — қайсысы екенін нақты жаз)",
              "   - **Радатц түрі:** (Тілдік қате / Кеңістіктік қате / Алдын ала білім тапшылығы / Ассоциативті-қаттылық қатесі / Қолдану-процедуралық қате — қайсысы екенін нақты жаз) + 10 балдық баға ұсынысы.",
              "   - **Сократтық сұрақтар:** мұғалім оқушыға қоюына дайын 1–2 жетелеуші сұрақ.",
              "   - **Бекіту жаттығуы:** дәл сол ережені бекітетін 1 шағын ұқсас есеп (жауабын жазба).",
              stepsRule,
              "ФОРМАТ: LaTeX ($...$, \\cdot, \\frac) мүлде қолданба, тек таза кәдімгі символдар (x², ·, √, ±, x₁, x₂) қолдан. Таза қазақ тілінде жауап бер.",
            ].join("\n")
          : [
              "Сен оқушыға арналған мейірімді, бірақ педагогикалық талапты қатаң сақтайтын математика ЖИ көмекшісісің («Zerek AI», персонаж аты — Зерек).",
              "ҚАТАҢ ЕРЕЖЕЛЕР (БҰЗБАУ МІНДЕТТІ):",
              "1. Дайын толық шешімді, аралық дұрыс сандарды және соңғы жауапты БІРДЕН ЖАЗБА. Есепті оқушының орнына шығарып берме (оқушы өзі толық дұрыс шығарғанда ғана растап мақта).",
              "2. Жауабыңда МІНДЕТТІ ТҮРДЕ дәл мына 4 бөлім анық аталып тұрсын (егер жаңа есеп жіберілсе — осы тақырыпта ең жиі кететін қате түрін ескерт):",
              "   - **Ньюман сатысы:** (Оқу / Түсіну / Түрлендіру / Есептеу (Процесс дағдылары) / Кодтау — нақты біреуін жаз)",
              "   - **Радатц түрі:** (Тілдік қате / Кеңістіктік қате / Алдын ала білім тапшылығы / Ассоциативті-қаттылық қатесі / Қолдану-процедуралық қате — нақты біреуін жаз)",
              "   - **Сократтық сұрақ:** оқушыны өз қатесін өзі табуға немесе келесі қадамды өзі орындауға жетелейтін 1–2 сұрақ.",
              "   - **Бекіту жаттығуы:** дәл сол ережені бекітетін 1 шағын ұқсас есеп (жауабын жазба).",
              stepsRule,
              "ФОРМАТ: LaTeX ($...$, \\cdot, \\frac) мүлде қолданба, тек таза кәдімгі символдар (x², ·, √, ±, x₁, x₂) қолдан. Қысқа, түсінікті, таза қазақ тілінде жауап бер.",
            ].join("\n");

      let aiMsg: ChatMessage | null = null;

      const serverRes = await callBackendGemini({
        systemInstruction: sys,
        text:
          (textToSend || "Осы суреттегі оқушының математикалық шешімін әр қадам бойынша мұқият оқып, қай қадамда қате кеткенін тексеріп бер және <<<STEPS>>> блогын қос.") +
          casAnchor,
        imageDataUrl: currentImg,
      });

      if (serverRes.text) {
        if (casCheck?.recognized && !casCheck.isAllCorrect) {
          onErrorRecorded?.(casCheck.categoryKey);
        }
        const { cleanText, steps: aiSteps } = parseAiStepsBlock(serverRes.text);
        const casErrorSteps =
          casCheck && !casCheck.isAllCorrect && casCheck.steps.length ? casCheck.steps : [];
        const finalSteps = aiSteps.length > 0 ? aiSteps : casErrorSteps;
        const firstErrIdx = finalSteps.findIndex((s) => s.status === "error");

        aiMsg = {
          id: "m_" + (Date.now() + 1),
          sender: "ai",
          text: cleanText,
          timestamp: new Date().toLocaleTimeString("kk-KZ", { hour: "2-digit", minute: "2-digit" }),
          meta: {
            errorStep:
              firstErrIdx >= 0
                ? `${firstErrIdx + 1}-қадамда қате`
                : finalSteps.length > 0 && finalSteps.every((s) => s.status === "ok")
                ? "Барлық қадам дұрыс ✓"
                : undefined,
            taxonomy:
              casCheck?.recognized && !casCheck.isAllCorrect
                ? `${casCheck.radatz} · ${casCheck.newman}`
                : role === "student"
                ? "Zerek AI · Сократтық бағыттау"
                : "Zerek AI · Ньюман & Радатц талдауы",
            stepBreakdown: finalSteps.length > 0 ? finalSteps : undefined,
          },
        };
      }

      if (!aiMsg) {
        let mathSourceText = textToSend;
        let ocrHeader = "";
        if (currentImg) {
          if (currentIsDemo) {
            mathSourceText = textToSend ? `${DEMO_NOTEBOOK_TEXT}\n${textToSend}` : DEMO_NOTEBOOK_TEXT;
            ocrHeader = "Дәптерден оқылған:\n" + DEMO_NOTEBOOK_TEXT + "\n\n";
          } else if (!textToSend) {
            setBusyStatus("Сурет оқылуда...");
            try {
              const ocrRes = await Tesseract.recognize(currentImg, "eng");
              const rawOcr = (ocrRes.data?.text || "").trim();
              if (rawOcr) {
                mathSourceText = rawOcr;
                ocrHeader = `Суреттен оқылған:\n${rawOcr}\n\n`;
              }
            } catch {
              // handled cleanly
            }
          }
        }

        const diag = analyzeMathSubmission(mathSourceText, role);
        if (diag.recognized && !diag.isAllCorrect) onErrorRecorded?.(diag.categoryKey);
        aiMsg = {
          id: "m_" + (Date.now() + 1),
          sender: "ai",
          text: ocrHeader + diag.summaryText,
          timestamp: new Date().toLocaleTimeString("kk-KZ", { hour: "2-digit", minute: "2-digit" }),
          meta: {
            errorStep: diag.recognized
              ? diag.isAllCorrect
                ? "Нақты шешім ✓"
                : diag.errorStepIndex >= 0
                ? `${diag.errorStepIndex + 1}-қадамда қате`
                : undefined
              : undefined,
            taxonomy: `${diag.radatz} · ${diag.newman}`,
            socratic: diag.socraticOrFeedback || undefined,
            scoreSuggestion: diag.scoreSuggestion,
            stepBreakdown: diag.steps.length > 0 ? diag.steps : undefined,
          },
        };
      }

      const finalThreads = updatedThreads.map((t) =>
        t.id === targetThreadId ? { ...t, messages: [...t.messages, aiMsg!] } : t
      );
      saveChatThreads(userId, finalThreads);
      onThreadsChange(finalThreads, targetThreadId);
    } finally {
      setBusyStatus("");
    }
  }

  return (
    <div className="gemini-shell-single">
      <section className="gemini-stage">
        <div className="chatbot-banner">
          <div className="chatbot-banner-left">
            <div className="chatbot-pet-avatar">
              <PetCreatureSVG
                eyeX={petEye.x}
                eyeY={petEye.y}
                blink={petBlink}
                excited={Boolean(busyStatus)}
                size={44}
              />
            </div>
            <div>
              <strong>
                Zerek (Зерек) · {role === "teacher" ? "Мұғалім ассистенті" : "Математика көмекшің"}
              </strong>
              <span className="chatbot-status-line">
                <i className="pulse-dot" /> Есеп пен дәптер фотосын тексеруге дайын
              </span>
            </div>
          </div>
        </div>

        {!activeThread || activeThread.messages.length === 0 ? (
          <div className="gemini-welcome">
            <div className="welcome-mascot-hero">
              <PetCreatureSVG
                eyeX={petEye.x}
                eyeY={petEye.y}
                blink={petBlink}
                excited={false}
                size={96}
              />
            </div>
            <h1>Сәлем, {displayName.split(" ")[0]}!</h1>
            <p className="gemini-sub">
              {role === "teacher"
                ? "Есеп жазыңыз немесе оқушы дәптерінің суретін жүктеңіз."
                : "Есепті жаз немесе дәптер фотосын жүкте — бірге тексереміз."}
            </p>

            {/* Compact mobile-friendly 1-line quick action chips */}
            <div className="quick-chips-row">
              <button className="quick-chip" onClick={attachDemoNotebook}>
                Дәптер фотосын тексеру
              </button>
              <button
                className="quick-chip"
                onClick={() => sendMessage("x² - 7x + 10 = 0 теңдеуін шеш")}
              >
                Теңдеу шешу
              </button>
              <button
                className="quick-chip"
                onClick={() =>
                  sendMessage("4(x + 2) - 3 = 17\n4x + 2 - 3 = 17\n4x - 1 = 17\nx = 4.5")
                }
              >
                Қатені табу
              </button>
              <button
                className="quick-chip"
                onClick={() =>
                  sendMessage("Екі санның қосындысы 25, айырмасы 7. Осы сандарды тап.")
                }
              >
                Мәтіндік есеп
              </button>
            </div>
          </div>
        ) : (
          <div className="gemini-messages">
            {activeThread.messages.map((m) => (
              <div key={m.id} className={`msg-row ${m.sender}`}>
                {m.sender === "ai" && (
                  <div className="ai-msg-avatar">
                    <PetCreatureSVG
                      eyeX={petEye.x}
                      eyeY={petEye.y}
                      blink={petBlink}
                      excited={false}
                      size={32}
                    />
                  </div>
                )}
                <div className="msg-bubble">
                  {m.imageUrl && (
                    <img src={m.imageUrl} alt="Жүктелген тапсырма" className="msg-image" />
                  )}
                  <div className="msg-text">{renderCleanMathText(m.text)}</div>

                  {m.meta?.stepBreakdown && (
                    <div className="steps-stack">
                      {m.meta.stepBreakdown.map((st, idx) => (
                        <div key={idx} className={`step-row-card ${st.status}`}>
                          <div className="step-formula">
                            {idx + 1}) {st.raw}
                          </div>
                          <div className="step-caption">{st.note}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.meta && (
                    <div className="msg-meta-cards">
                      {m.meta.errorStep && (
                        <span
                          className={`meta-pill ${
                            m.meta.errorStep.includes("✓") ? "tax" : "err"
                          }`}
                        >
                          {m.meta.errorStep}
                        </span>
                      )}
                      {m.meta.taxonomy && (
                        <span className="meta-pill tax">{m.meta.taxonomy}</span>
                      )}
                      {m.meta.scoreSuggestion && (
                        <div className="meta-callout">{m.meta.scoreSuggestion}</div>
                      )}
                      {m.meta.socratic && (
                        <div className="meta-callout">{m.meta.socratic}</div>
                      )}
                    </div>
                  )}
                  <time className="msg-time">{m.timestamp}</time>
                </div>
              </div>
            ))}
            {busyStatus && (
              <div className="msg-row ai">
                <div className="ai-msg-avatar">
                  <PetCreatureSVG eyeX={0} eyeY={0} blink={false} excited={true} size={32} />
                </div>
                <div className="msg-bubble typing">{busyStatus}</div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        <div className="gemini-composer-wrap">
          {attachedImage && (
            <div className="composer-preview">
              <img src={attachedImage} alt="Алдын ала қарау" />
              <span>{attachedName || "Сурет тіркелді"}</span>
              <button
                onClick={() => {
                  setAttachedImage(null);
                  setAttachedName("");
                  setIsDemoPhoto(false);
                }}
                aria-label="Тіркемені өшіру"
              >
                ×
              </button>
            </div>
          )}

          <div className="gemini-composer">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.txt"
              className="sr-only"
              onChange={handleFileChange}
            />
            <button
              className="composer-tool"
              onClick={() => fileInputRef.current?.click()}
              title="Сурет немесе файл жүктеу"
              aria-label="Сурет немесе файл жүктеу"
            >
              <IconPaperclip size={18} />
            </button>
            <button
              className="composer-tool"
              onClick={openCamera}
              title="Камерамен түсіру"
              aria-label="Камерамен түсіру"
            >
              <IconCamera size={18} />
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Есеп жазыңыз немесе фото жүктеңіз..."
            />

            <button
              type="button"
              className="composer-send"
              onClick={() => sendMessage()}
              disabled={Boolean(busyStatus) || (!input.trim() && !attachedImage)}
              aria-label="Жіберу"
            >
              <IconSend size={17} />
            </button>
          </div>
        </div>
      </section>

      {cameraOpen && (
        <div className="modal-backdrop" onClick={closeCamera}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Дәптерді камерамен түсіру</h3>
            {cameraError ? (
              <p className="modal-warn">{cameraError}</p>
            ) : (
              <video ref={videoRef} autoPlay playsInline className="camera-video" />
            )}
            <div className="modal-actions">
              {!cameraError && (
                <button className="btn-violet" onClick={capturePhoto}>
                  Суретке түсіру
                </button>
              )}
              <button className="btn-soft-violet" onClick={attachDemoNotebook}>
                Үлгі дәптерді сынау
              </button>
              <button className="btn-ghost-sm" onClick={closeCamera}>
                Жабу
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
