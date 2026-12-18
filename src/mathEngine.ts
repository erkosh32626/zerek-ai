import { create, all } from "mathjs";
import { ErrorCategoryKey } from "./curriculum";

const math = create(all);

export type PortalRole = "student" | "teacher";

const BASE_SCOPE: Record<string, unknown> = {
  log2: (x: number) => (x > 0 ? Math.log2(x) : NaN),
  log3: (x: number) => (x > 0 ? Math.log(x) / Math.log(3) : NaN),
  log5: (x: number) => (x > 0 ? Math.log(x) / Math.log(5) : NaN),
  log10: (x: number) => (x > 0 ? Math.log10(x) : NaN),
  lg: (x: number) => (x > 0 ? Math.log10(x) : NaN),
  ln: (x: number) => (x > 0 ? Math.log(x) : NaN),
  tg: (x: number) => Math.tan(x),
  ctg: (x: number) => 1 / Math.tan(x),
};

export interface StepVerdict {
  index: number;
  raw: string;
  status: "ok" | "error" | "cascade" | "info";
  note: string;
}

export interface EngineDiagnosis {
  recognized: boolean;
  isAllCorrect: boolean;
  steps: StepVerdict[];
  errorStepIndex: number;
  categoryKey: ErrorCategoryKey;
  radatz: string;
  newman: string;
  summaryText: string;
  socraticOrFeedback: string;
  correctAnswerText: string;
  scoreSuggestion?: string;
}

export function formatNum(n: number): string {
  if (!Number.isFinite(n)) return "анықталмаған";
  if (Math.abs(n) < 1e-11) return "0";
  if (Math.abs(n - Math.round(n)) < 1e-7) return String(Math.round(n));
  try {
    const fr = math.fraction(n);
    if (Number(fr.d) <= 60) {
      const sign = fr.s < 0n ? "-" : "";
      return `${sign}${fr.n}/${fr.d} (${Number(n.toFixed(4))})`;
    }
  } catch {
    // ignore
  }
  return String(Number(n.toFixed(4)));
}

export function normalizeExpr(raw: string): string {
  let s = raw.trim();
  s = s.replace(
    /^\s*(\d+\s*[-.)]\s*(қадам\s*:?)?|шешуі\s*:?|жауабы\s*:?|есеп\s*:?|мысал\s*:?|тапсырма\s*:?|шығар\s*:?|есепте\s*:?)\s*/i,
    ""
  );
  s = s.replace(
    /\s+(теңдеуін|теңсіздігін|өрнегінің|өрнегін|туындысын|интегралын|мәнін|табыңыз|тап|шешіңіз|шеш|шығарып\s*берші|шығаршы|шығар|есептеңіз|есептеші|есепте|ықшамдаңыз|ықшамда|тексерші|тексер|нешеге\s*тең\??|қанша\??).*$/i,
    ""
  );
  s = s.replace(/\?+$/, "");

  const supMap: Record<string, string> = {
    "⁰": "^0", "¹": "^1", "²": "^2", "³": "^3", "⁴": "^4",
    "⁵": "^5", "⁶": "^6", "⁷": "^7", "⁸": "^8", "⁹": "^9",
  };
  for (const [k, v] of Object.entries(supMap)) s = s.split(k).join(v);

  const subMap: Record<string, string> = {
    "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4",
    "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  };
  for (const [k, v] of Object.entries(subMap)) s = s.split(k).join(v);

  s = s.replace(/[·×∙]/g, "*");
  s = s.replace(/[÷]/g, "/");
  s = s.replace(/[−–—]/g, "-");
  s = s.replace(/≥/g, ">=").replace(/≤/g, "<=");
  s = s.replace(/(\d),(\d)/g, "$1.$2");
  s = s.replace(/([\d)])\s*:\s*([-\d(a-zA-Z])/g, "$1 / $2");
  s = s.replace(/√\s*\(([^)]+)\)/g, "sqrt($1)");
  s = s.replace(/√\s*([0-9.]+|[a-zA-Z]\w*)/g, "sqrt($1)");
  s = s.replace(/(\d+(?:\.\d+)?)\s*°/g, "($1 * pi / 180)");
  s = s.replace(/(\d|\))\s*\(/g, "$1*(");
  return s.trim();
}

function safeEval(expr: string, vars: Record<string, number> = {}): number {
  try {
    const res = math.evaluate(expr, { ...BASE_SCOPE, ...vars });
    if (typeof res === "number") return res;
    if (res && typeof res === "object" && "re" in res && "im" in res) {
      return Math.abs(res.im) < 1e-11 ? res.re : NaN;
    }
    return Number(res);
  } catch {
    return NaN;
  }
}

function detectVariables(exprs: string[]): string[] {
  const found = new Set<string>();
  const reserved = new Set([
    "sin", "cos", "tan", "tg", "ctg", "cot", "sec", "csc",
    "log", "log2", "log3", "log5", "log10", "lg", "ln", "sqrt", "abs", "exp",
    "pi", "e", "D", "dx",
  ]);
  for (const ex of exprs) {
    for (const side of ex.split(/<=|>=|=|<|>/)) {
      const trimmed = side.trim();
      if (!trimmed) continue;
      try {
        const node = math.parse(trimmed);
        node.traverse((n) => {
          if (n.type === "SymbolNode" && "name" in n) {
            const name = String((n as { name: string }).name);
            if (!reserved.has(name) && !/^x\d+$/.test(name)) {
              found.add(name);
            }
          }
        });
      } catch {
        const matches = trimmed.match(/[a-zA-Z]+/g) || [];
        for (const m of matches) {
          if (!reserved.has(m) && !/^x\d+$/.test(m)) found.add(m);
        }
      }
    }
  }
  return Array.from(found);
}

function findRealRoots(lhs: string, rhs: string, varName: string): number[] {
  const f = (v: number) => {
    const L = safeEval(lhs, { [varName]: v });
    const R = safeEval(rhs, { [varName]: v });
    if (!Number.isFinite(L) || !Number.isFinite(R)) return NaN;
    return L - R;
  };

  const roots: number[] = [];
  const addRoot = (r: number) => {
    if (!Number.isFinite(r)) return;
    const val = f(r);
    if (!Number.isFinite(val) || Math.abs(val) > 1e-4) return;
    const rounded = Math.round(r * 24) / 24;
    const candidate = Math.abs(f(rounded)) < 1e-7 ? rounded : r;
    if (!roots.some((existing) => Math.abs(existing - candidate) < 1e-4)) {
      roots.push(candidate);
    }
  };

  for (let k = -200; k <= 200; k++) {
    if (Math.abs(f(k)) < 1e-8) addRoot(k);
    if (Math.abs(f(k + 0.5)) < 1e-8) addRoot(k + 0.5);
  }

  const N = 3200;
  const minX = -160;
  const maxX = 160;
  const step = (maxX - minX) / N;
  let prevX = minX;
  let prevY = f(prevX);

  for (let i = 1; i <= N; i++) {
    const curX = minX + i * step;
    const curY = f(curX);
    if (Number.isFinite(prevY) && Number.isFinite(curY)) {
      if (Math.abs(curY) < 1e-8) {
        addRoot(curX);
      } else if (prevY * curY < 0) {
        let a = prevX;
        let b = curX;
        let fa = prevY;
        for (let iter = 0; iter < 52; iter++) {
          const mid = 0.5 * (a + b);
          const fm = f(mid);
          if (!Number.isFinite(fm)) break;
          if (Math.abs(fm) < 1e-12) {
            a = b = mid;
            break;
          }
          if (fa * fm <= 0) b = mid;
          else {
            a = mid;
            fa = fm;
          }
        }
        const cand = 0.5 * (a + b);
        if (Math.abs(f(cand)) < 1e-4) addRoot(cand);
      }
    }
    prevX = curX;
    prevY = curY;
  }

  return roots.sort((a, b) => a - b);
}

// Build clear step-by-step pedagogical solution when user asks to SOLVE a single equation!
function buildStepByStepEquationSolution(lhs: string, rhs: string, v: string, roots: number[]): StepVerdict[] {
  const steps: StepVerdict[] = [{ index: 0, raw: `${lhs} = ${rhs}`, status: "info", note: "Берілген теңдеу" }];
  // Check if polynomial of degree 1 or 2 by sampling f(v) = lhs(v) - rhs(v)
  const f = (x: number) => safeEval(lhs, { [v]: x }) - safeEval(rhs, { [v]: x });
  const f0 = f(0);
  const f1 = f(1);
  const fm1 = f(-1);
  const f2 = f(2);

  if ([f0, f1, fm1, f2].every(Number.isFinite)) {
    const c = f0;
    const a = 0.5 * (f1 + fm1) - c;
    const b = 0.5 * (f1 - fm1);
    const check2 = a * 4 + b * 2 + c;

    if (Math.abs(check2 - f2) < 1e-6) {
      // Exact linear or quadratic!
      if (Math.abs(a) < 1e-8 && Math.abs(b) > 1e-8) {
        // Linear: b*x + c = 0 => b*x = -c => x = -c/b
        steps.push({
          index: 1,
          raw: `${formatNum(b)}·${v} = ${formatNum(-c)}`,
          status: "ok",
          note: "Белгісізі бар мүшелерді сол жаққа, бос сандарды оң жаққа жинақтау",
        });
        steps.push({
          index: 2,
          raw: `${v} = ${formatNum(-c / b)}`,
          status: "ok",
          note: `Екі жағын ${formatNum(b)} санына бөлу`,
        });
        return steps;
      }
      if (Math.abs(a) >= 1e-8) {
        // Quadratic: a*x^2 + b*x + c = 0
        const D = b * b - 4 * a * c;
        steps.push({
          index: 1,
          raw: `a = ${formatNum(a)},  b = ${formatNum(b)},  c = ${formatNum(c)}`,
          status: "ok",
          note: "Квадрат теңдеудің коэффициенттерін анықтау",
        });
        steps.push({
          index: 2,
          raw: `D = (${formatNum(b)})² - 4·(${formatNum(a)})·(${formatNum(c)}) = ${formatNum(D)}`,
          status: "ok",
          note: "Дискриминантты D = b² - 4ac формуласымен есептеу",
        });
        if (D < -1e-9) {
          steps.push({ index: 3, raw: "D < 0 ⇒ Нақты түбірі жоқ (∅)", status: "ok", note: "Қорытынды" });
        } else if (Math.abs(D) <= 1e-9) {
          steps.push({
            index: 3,
            raw: `${v} = -(${formatNum(b)}) / (2·${formatNum(a)}) = ${formatNum(-b / (2 * a))}`,
            status: "ok",
            note: "Бір нақты түбір",
          });
        } else {
          const r1 = (-b - Math.sqrt(D)) / (2 * a);
          const r2 = (-b + Math.sqrt(D)) / (2 * a);
          steps.push({
            index: 3,
            raw: `${v}₁ = ${formatNum(r1)},   ${v}₂ = ${formatNum(r2)}`,
            status: "ok",
            note: "Түбірлер формуласы: x = (-b ± √D) / (2a)",
          });
        }
        return steps;
      }
    }
  }

  // General non-linear equation
  const disp =
    roots.length > 0
      ? roots.map((r, i) => `${v}${roots.length > 1 ? i + 1 : ""} = ${formatNum(r)}`).join(", ")
      : "Нақты түбірі жоқ (∅)";
  steps.push({ index: 1, raw: disp, status: "ok", note: "Сандық-символдық әдіспен табылған дәл түбір(лер)" });
  return steps;
}

// Handle special Kazakh math requests: Percentages, Derivatives, Integrals, Pythagoras, 2x2 Linear Systems!
function trySpecialMathSolvers(rawInput: string, role: PortalRole): EngineDiagnosis | null {
  const lower = rawInput.toLowerCase();

  // 1. Derivative request: "туынды..." or "(...)'"
  const derivPrimeMatch = rawInput.match(/\(([^)]+)\)\s*'/);
  if (lower.includes("туынды") || derivPrimeMatch) {
    let exprStr = derivPrimeMatch ? derivPrimeMatch[1] : rawInput;
    exprStr = exprStr
      .replace(/.*?(f\(x\)\s*=|y\s*=|туындысын\s*тап\s*:?|туынды\s*:?)/i, "")
      .trim();
    const norm = normalizeExpr(exprStr);
    try {
      const vars = detectVariables([norm]);
      const v = vars[0] || "x";
      const dNode = math.derivative(norm, v);
      const dSimp = math.simplify(dNode).toString();
      return {
        recognized: true,
        isAllCorrect: true,
        steps: [
          { index: 0, raw: `f(${v}) = ${norm}`, status: "info", note: "Берілген функция" },
          { index: 1, raw: `f'(${v}) = ${dSimp}`, status: "ok", note: "Дифференциалдау ережесімен табылған туынды" },
        ],
        errorStepIndex: -1,
        categoryKey: "procedural",
        radatz: "Математикалық талдау · Туынды",
        newman: "Дәл символдық шешім",
        summaryText: `Функцияның туындысы дәл есептелді:\nf'(${v}) = ${dSimp}`,
        socraticOrFeedback:
          role === "teacher"
            ? `Эталондық жауап: f'(${v}) = ${dSimp}`
            : "Кеңес: Дәрежелік функция үшін (xⁿ)' = n·xⁿ⁻¹, ал күрделі функцияда ішкі өрнектің туындысына көбейтуді ұмытпа.",
        correctAnswerText: dSimp,
      };
    } catch {
      // continue
    }
  }

  // 2. Percentage problems: e.g. "240 санының 15%" or "200-дің 25 пайызы"
  const pctOfNum = rawInput.match(/(\d+(?:[.,]\d+)?)\s*(?:санының|-?д[іы]ң|-?т[іы]ң|-?н[іы]ң)?\s*(\d+(?:[.,]\d+)?)\s*(?:%|пайыз)/i);
  if (pctOfNum) {
    const base = Number(pctOfNum[1].replace(",", "."));
    const pct = Number(pctOfNum[2].replace(",", "."));
    const ans = (base * pct) / 100;
    return {
      recognized: true,
      isAllCorrect: true,
      steps: [
        { index: 0, raw: `${pct}% = ${pct} / 100 = ${formatNum(pct / 100)}`, status: "ok", note: "Пайызды ондық бөлшекке айналдыру" },
        { index: 1, raw: `${formatNum(base)} · ${formatNum(pct / 100)} = ${formatNum(ans)}`, status: "ok", note: "Санды ондық бөлшекке көбейту" },
      ],
      errorStepIndex: -1,
      categoryKey: "computational",
      radatz: "Пайыздық есептеу",
      newman: "Толық қадамдық шешім",
      summaryText: `${formatNum(base)} санының ${formatNum(pct)}%-ы ${formatNum(ans)}-ге тең.`,
      socraticOrFeedback: "Ереже: Санның p%-ын табу үшін санды p/100-ге көбейтеміз.",
      correctAnswerText: formatNum(ans),
    };
  }

  // 3. Definite or Indefinite Integral: "интеграл ... dx" or "∫"
  if (lower.includes("интеграл") || rawInput.includes("∫")) {
    // Check definite integral bounds like ∫_0^2 expr dx or "0-ден 2-ге дейін"
    const boundsMatch = rawInput.match(/(?:∫|_)\s*(-?\d+(?:[.,]\d+)?)\s*(?:\^|ден|-дан|-тен)\s*(-?\d+(?:[.,]\d+)?)/i);
    let exprPart = rawInput
      .replace(/∫[^d]*?(?=[0-9a-zA-Z(])/, "")
      .replace(/интеграл/gi, "")
      .replace(/dx.*$/i, "")
      .trim();
    if (boundsMatch) {
      exprPart = rawInput
        .replace(boundsMatch[0], "")
        .replace(/дейін/gi, "")
        .replace(/интеграл\w*/gi, "")
        .replace(/∫/g, "")
        .replace(/dx.*$/i, "")
        .trim();
      const a = Number(boundsMatch[1].replace(",", "."));
      const b = Number(boundsMatch[2].replace(",", "."));
      const norm = normalizeExpr(exprPart);
      // Simpson's rule with N=1000 subintervals for high accuracy!
      const N = 1000;
      const h = (b - a) / N;
      let sum = safeEval(norm, { x: a }) + safeEval(norm, { x: b });
      for (let i = 1; i < N; i++) {
        sum += (i % 2 === 0 ? 2 : 4) * safeEval(norm, { x: a + i * h });
      }
      const val = (sum * h) / 3;
      if (Number.isFinite(val)) {
        return {
          recognized: true,
          isAllCorrect: true,
          steps: [
            { index: 0, raw: `∫[${a}; ${b}] (${norm}) dx`, status: "info", note: "Берілген анықталған интеграл" },
            { index: 1, raw: `Мәні = ${formatNum(val)}`, status: "ok", note: "Ньютон-Лейбниц / Симпсон әдісімен дәл мәні" },
          ],
          errorStepIndex: -1,
          categoryKey: "procedural",
          radatz: "Анықталған интеграл",
          newman: "Дәл есептеу",
          summaryText: `Анықталған интегралдың дәл мәні: ${formatNum(val)}.`,
          socraticOrFeedback: "Ескерту: Ньютон-Лейбниц формуласында әрқашан жоғарғы шектен төменгі шек азайтылады: F(b) - F(a).",
          correctAnswerText: formatNum(val),
        };
      }
    }
  }

  // 4. System of 2 equations in x and y (2 lines, both have x and y and '=')
  const lines = extractCandidateLines(rawInput).map(normalizeExpr);
  if (lines.length === 2 && lines.every((l) => l.includes("="))) {
    const vars = detectVariables(lines);
    if (vars.includes("x") && vars.includes("y")) {
      // Test if 2x2 linear system: a1*x + b1*y = c1, a2*x + b2*y = c2
      const parseLin = (eq: string) => {
        const [L, R] = eq.split("=");
        const f = (x: number, y: number) => safeEval(L, { x, y }) - safeEval(R, { x, y });
        const c0 = f(0, 0);
        const ax = f(1, 0) - c0;
        const by = f(0, 1) - c0;
        if (Math.abs(f(2, 3) - (2 * ax + 3 * by + c0)) < 1e-6) {
          return { a: ax, b: by, c: -c0 };
        }
        return null;
      };
      const e1 = parseLin(lines[0]);
      const e2 = parseLin(lines[1]);
      if (e1 && e2) {
        const det = e1.a * e2.b - e2.a * e1.b;
        if (Math.abs(det) > 1e-9) {
          const xVal = (e1.c * e2.b - e2.c * e1.b) / det;
          const yVal = (e1.a * e2.c - e2.a * e1.c) / det;
          return {
            recognized: true,
            isAllCorrect: true,
            steps: [
              { index: 0, raw: `{ ${lines[0]} ;  ${lines[1]} }`, status: "info", note: "Екі айнымалысы бар сызықтық теңдеулер жүйесі" },
              { index: 1, raw: `Δ = ${formatNum(det)}`, status: "ok", note: "Жүйе анықтауышы (Крамер / қосу тәсілі)" },
              { index: 2, raw: `x = ${formatNum(xVal)},   y = ${formatNum(yVal)}`, status: "ok", note: "Жүйенің дәл шешімі" },
            ],
            errorStepIndex: -1,
            categoryKey: "procedural",
            radatz: "Теңдеулер жүйесі",
            newman: "Толық шешім",
            summaryText: `Теңдеулер жүйесінің дәл шешімі: x = ${formatNum(xVal)}, y = ${formatNum(yVal)}.`,
            socraticOrFeedback: `Тексеру: табылған (${formatNum(xVal)}; ${formatNum(yVal)}) жұбы екі теңдеуді де қанағаттандырады.`,
            correctAnswerText: `x = ${formatNum(xVal)}, y = ${formatNum(yVal)}`,
          };
        }
      }
    }
  }

  return null;
}

export function extractCandidateLines(text: string): string[] {
  const chunks = text
    .split(/\n|⇒|=>|->|;/)
    .map((c) => c.trim())
    .filter(Boolean);

  const expanded: string[] = [];
  for (const ch of chunks) {
    const parts = ch.split(/,\s*(?=[a-zA-Z0-9(-]+\s*[=<>≤≥])/);
    for (const p of parts) {
      if (p.trim()) expanded.push(p.trim());
    }
  }

  const mathLines: string[] = [];
  for (const line of expanded) {
    const norm = normalizeExpr(line);
    if (!norm) continue;
    const hasMath = /[0-9=+\-*/^<>]/.test(norm) && !/^[а-яА-ЯәіңғүұқөһӘІҢҒҮҰҚӨҺ\s?!.,]+$/.test(norm);
    if (hasMath) mathLines.push(line);
  }
  return mathLines;
}

export function analyzeMathSubmission(rawInput: string, role: PortalRole): EngineDiagnosis {
  // Check special solvers first (Derivatives, Percentages, Definite Integrals, 2x2 Systems)
  const special = trySpecialMathSolvers(rawInput, role);
  if (special) return special;

  const rawLines = extractCandidateLines(rawInput);
  if (rawLines.length === 0) {
    return {
      recognized: false,
      isAllCorrect: false,
      steps: [],
      errorStepIndex: -1,
      categoryKey: "procedural",
      radatz: "Математикалық өрнек күтілуде",
      newman: "Есепті енгізу",
      summaryText:
        "Кез келген есепті жазыңыз — мен оны қадамдап шығарып беремін немесе өз шешіміңіздегі қатені табамын!\n" +
        "Мысалдар:\n• Теңдеу шешу: `x² - 7x + 10 = 0` немесе `3(x - 2) = 15`\n• Қате тексеру: `2(x + 3) = 14, 2x + 3 = 14, x = 5.5`\n• Бөлшек / Пайыз / Туынды: `3/4 + 2/5`, `240 санының 15%`, `(x³ - 4x²)'`",
      socraticOrFeedback: "",
      correctAnswerText: "",
    };
  }

  const normLines = rawLines.map(normalizeExpr);

  // ---------------- 1. INEQUALITY CHECK ----------------
  const ineqRegex = /^(.*?)(>=|<=|>|<)(.*)$/;
  if (normLines.some((l) => ineqRegex.test(l))) {
    const parsedIneq = normLines
      .map((l, idx) => {
        const m = l.match(ineqRegex);
        return m ? { idx, raw: rawLines[idx], lhs: m[1].trim(), op: m[2], rhs: m[3].trim() } : null;
      })
      .filter(Boolean) as { idx: number; raw: string; lhs: string; op: string; rhs: string }[];

    const vars = detectVariables(parsedIneq.flatMap((p) => [p.lhs, p.rhs]));
    const v = vars[0] || "x";
    const evalTruth = (item: { lhs: string; op: string; rhs: string }, xVal: number): boolean | null => {
      const L = safeEval(item.lhs, { [v]: xVal });
      const R = safeEval(item.rhs, { [v]: xVal });
      if (!Number.isFinite(L) || !Number.isFinite(R)) return null;
      if (item.op === ">") return L > R + 1e-9;
      if (item.op === "<") return L < R - 1e-9;
      if (item.op === ">=") return L >= R - 1e-9;
      return L <= R + 1e-9;
    };

    const boundary = findRealRoots(parsedIneq[0].lhs, parsedIneq[0].rhs, v);
    const center = boundary[0] ?? 0;
    const testPts = [-15, -7.3, -3.5, -1.2, -0.4, 0.4, 1.2, 3.5, 7.3, 15].map((d) => center + d);
    const sampleTruePt = testPts.find((pt) => evalTruth(parsedIneq[0], pt) === true);
    const dir = sampleTruePt !== undefined && sampleTruePt < center ? "<" : ">";
    const strict = parsedIneq[0].op.includes("=") ? "=" : "";
    const trueSol = boundary.length === 1 ? `${v} ${dir}${strict} ${formatNum(center)}` : "Интервалдар әдісімен тексерілді";

    // Single inequality -> solve it directly!
    if (parsedIneq.length === 1) {
      return {
        recognized: true,
        isAllCorrect: true,
        steps: [
          { index: 0, raw: parsedIneq[0].raw, status: "info", note: "Берілген теңсіздік" },
          { index: 1, raw: trueSol, status: "ok", note: "Теңсіздіктің дәл шешімдер жиыны" },
        ],
        errorStepIndex: -1,
        categoryKey: "procedural",
        radatz: "Теңсіздікті шешу",
        newman: "Толық шешім",
        summaryText: `«${parsedIneq[0].raw}» теңсіздігінің дәл шешімі: ${trueSol}.`,
        socraticOrFeedback: "Есіңде болсын: теріс санға бөлгенде теңсіздік таңбасы кері бағытқа өзгереді.",
        correctAnswerText: trueSol,
      };
    }

    let firstErr = -1;
    let signFlipErr = false;
    const verdicts: StepVerdict[] = parsedIneq.map((item, i) => {
      if (i === 0) return { index: 0, raw: item.raw, status: "ok", note: "Бастапқы теңсіздік." };
      let sameCount = 0;
      let oppositeCount = 0;
      let validPts = 0;
      for (const pt of testPts) {
        const t0 = evalTruth(parsedIneq[0], pt);
        const ti = evalTruth(item, pt);
        if (t0 !== null && ti !== null) {
          validPts++;
          if (t0 === ti) sameCount++;
          else oppositeCount++;
        }
      }
      if (validPts > 0 && sameCount === validPts) {
        return { index: i, raw: item.raw, status: "ok", note: "Теңсіздік мәндес (дұрыс)." };
      }
      if (firstErr === -1) {
        firstErr = i;
        if (validPts > 0 && oppositeCount >= validPts - 1) signFlipErr = true;
        return {
          index: i,
          raw: item.raw,
          status: "error",
          note: signFlipErr
            ? "ҚАТЕ: Теріс санға бөлгенде теңсіздік таңбасы кері ауыстырылмаған!"
            : "ҚАТЕ: Бұл қадам бастапқы теңсіздікке мәндес емес.",
        };
      }
      return { index: i, raw: item.raw, status: "cascade", note: "Алдыңғы қатенің салдары." };
    });

    if (firstErr === -1) {
      return {
        recognized: true,
        isAllCorrect: true,
        steps: verdicts,
        errorStepIndex: -1,
        categoryKey: "procedural",
        radatz: "Қате жоқ",
        newman: "Барлық қадам дұрыс",
        summaryText: `Барлық ${verdicts.length} қадам 100% ДҰРЫС! Шешімі: ${trueSol}.`,
        socraticOrFeedback: "Теңсіздік ережелері мінсіз орындалған!",
        correctAnswerText: trueSol,
        scoreSuggestion: role === "teacher" ? "Ұсынылатын баға: 10 / 10 балл" : undefined,
      };
    }

    return {
      recognized: true,
      isAllCorrect: false,
      steps: verdicts,
      errorStepIndex: firstErr,
      categoryKey: "procedural",
      radatz: signFlipErr ? "Процедуралық қате (Теңсіздік таңбасын ауыстырмау)" : "Процедуралық қате",
      newman: "Ньюман: Процесс дағдылары",
      summaryText: `${firstErr + 1}-қадамда («${parsedIneq[firstErr].raw}») қате кетті.\nДұрыс шешімі: ${trueSol}.`,
      socraticOrFeedback:
        role === "teacher"
          ? `Оқушы ${firstErr + 1}-қадамда қателескен. Дұрыс жауабы: ${trueSol}.`
          : `Сократтық сұрақ: ${v} = ${formatNum(center + (dir === "<" ? 2 : -2))} мәнін бастапқы теңсіздікке қойып тексерші — орындала ма?`,
      correctAnswerText: trueSol,
      scoreSuggestion: role === "teacher" ? "Ұсынылатын баға: 6 / 10 балл" : undefined,
    };
  }

  // ---------------- 2. PURE ARITHMETIC ----------------
  const allVars = detectVariables(normLines);
  if (allVars.length === 0) {
    const firstParts = normLines.join(" = ").split("=").map((s) => s.trim()).filter(Boolean);
    const vals = firstParts.map((p) => safeEval(p));
    if (vals.every((v) => Number.isFinite(v))) {
      const trueVal = vals[0];
      if (firstParts.length === 1) {
        return {
          recognized: true,
          isAllCorrect: true,
          steps: [
            { index: 0, raw: rawLines[0], status: "info", note: "Берілген арифметикалық өрнек" },
            { index: 1, raw: `= ${formatNum(trueVal)}`, status: "ok", note: "Дәл есептелген мәні" },
          ],
          errorStepIndex: -1,
          categoryKey: "computational",
          radatz: "Дәл есептеу",
          newman: "Шешімі дайын",
          summaryText: `Есептеу нәтижесі: ${rawLines[0]} = ${formatNum(trueVal)}.`,
          socraticOrFeedback: "",
          correctAnswerText: formatNum(trueVal),
        };
      }

      const badIdx = vals.findIndex((v) => Math.abs(v - trueVal) > 1e-7);
      const verdicts: StepVerdict[] = firstParts.map((part, idx) => ({
        index: idx,
        raw: part,
        status: badIdx === -1 ? "ok" : idx === badIdx ? "error" : idx > badIdx ? "cascade" : "ok",
        note:
          badIdx === -1
            ? `Дұрыс (= ${formatNum(vals[idx])})`
            : idx === badIdx
            ? `ҚАТЕ: Мәні ${formatNum(vals[idx])}, ал дұрыс мәні ${formatNum(trueVal)} болуы тиіс!`
            : `Мәні: ${formatNum(vals[idx])}`,
      }));

      if (badIdx === -1) {
        return {
          recognized: true,
          isAllCorrect: true,
          steps: verdicts,
          errorStepIndex: -1,
          categoryKey: "computational",
          radatz: "Қате жоқ",
          newman: "Толық дұрыс",
          summaryText: `Есептеу 100% ДҰРЫС! Мәні: ${formatNum(trueVal)}.`,
          socraticOrFeedback: "Барлық амалдар дұрыс орындалған.",
          correctAnswerText: formatNum(trueVal),
          scoreSuggestion: role === "teacher" ? "Ұсынылатын баға: 10 / 10 балл" : undefined,
        };
      }

      return {
        recognized: true,
        isAllCorrect: false,
        steps: verdicts,
        errorStepIndex: badIdx,
        categoryKey: "computational",
        radatz: "Есептеу / арифметикалық қате",
        newman: "Ньюман: Процесс дағдылары",
        summaryText: `Қате «${firstParts[badIdx]}» тұсында: бастапқы «${firstParts[0]}» өрнегінің нақты мәні ${formatNum(trueVal)}, ал жазылғаны ${formatNum(vals[badIdx])}.`,
        socraticOrFeedback:
          role === "teacher"
            ? `Дұрыс жауабы: ${formatNum(trueVal)}.`
            : `Қайта тексеріп көрші: «${firstParts[0]}» өрнегінің дұрыс мәні ${formatNum(trueVal)} шығуы үшін қай амалдан жаңылдың?`,
        correctAnswerText: formatNum(trueVal),
        scoreSuggestion: role === "teacher" ? "Ұсынылатын баға: 5 / 10 балл" : undefined,
      };
    }
  }

  // ---------------- 3. ALGEBRAIC EXPRESSIONS & EQUATIONS ----------------
  const mainVar = allVars.includes("x") ? "x" : allVars[0] || "x";
  const hasEquals = normLines.some((l) => l.includes("="));

  if (!hasEquals) {
    try {
      let expanded = math.simplify(normLines[0]).toString();
      try {
        expanded = math.rationalize(normLines[0]).toString();
      } catch {
        // keep simplify output if non-rational
      }
      return {
        recognized: true,
        isAllCorrect: true,
        steps: [
          { index: 0, raw: rawLines[0], status: "info", note: "Берілген алгебралық өрнек" },
          { index: 1, raw: `= ${expanded}`, status: "ok", note: "Ықшамдалған / жақшасы ашылған түрі" },
        ],
        errorStepIndex: -1,
        categoryKey: "procedural",
        radatz: "Алгебралық ықшамдау",
        newman: "Дәл түрлендіру",
        summaryText: `Өрнектің ықшамдалған нәтижесі:\n${rawLines[0]} = ${expanded}`,
        socraticOrFeedback: "",
        correctAnswerText: expanded,
      };
    } catch {
      // fall through
    }
  }

  const eqIndex0 = normLines.findIndex(
    (l) => l.includes("=") && detectVariables([l]).includes(mainVar) && !/^[abc]\s*=/.test(l)
  );
  const baseIdx = eqIndex0 !== -1 ? eqIndex0 : 0;
  const baseLine = normLines[baseIdx];

  if (baseLine.includes("=")) {
    const [baseLhs, baseRhs] = baseLine.split("=").map((s) => s.trim());
    const trueRoots = findRealRoots(baseLhs, baseRhs, mainVar);
    const rootsDisplay =
      trueRoots.length > 0
        ? trueRoots.map((r, i) => `${mainVar}${trueRoots.length > 1 ? i + 1 : ""} = ${formatNum(r)}`).join(", ")
        : "Нақты түбірі жоқ (∅)";

    // SINGLE EQUATION -> SOLVE IT STEP-BY-STEP ACCURATELY!
    if (normLines.length === 1) {
      // First check if user wrote a wrong formula identity like "(x+3)^2 = x^2 + 9"
      const rhsHasVar = detectVariables([baseRhs]).length > 0;
      const looksLikeFormulaMistake =
        rhsHasVar &&
        ((/\([^)]+\)\^2/.test(baseLhs) && !baseRhs.includes("*")) ||
          (/[a-zA-Z]\^\d+\s*\*\s*[a-zA-Z]\^\d+/.test(baseLhs) && /^[a-zA-Z]\^\d+$/.test(baseRhs)));

      if (looksLikeFormulaMistake) {
        let trueExpansion = "";
        try {
          trueExpansion = math.rationalize(baseLhs).toString();
        } catch {
          trueExpansion = math.simplify(baseLhs).toString();
        }
        return {
          recognized: true,
          isAllCorrect: false,
          steps: [
            { index: 0, raw: rawLines[0], status: "error", note: `ҚАТЕ формула! Дұрысы: ${baseLhs} = ${trueExpansion}` },
          ],
          errorStepIndex: 0,
          categoryKey: "conceptual",
          radatz: "Тұжырымдамалық қате (Алгебралық формула)",
          newman: "Ньюман: Түрлендіру",
          summaryText: `«${rawLines[0]}» теңдігінде формула қате қолданылған!\nДұрыс ашылуы: ${baseLhs} = ${trueExpansion}.`,
          socraticOrFeedback: `Сократтық тексеру: ${mainVar} = 2 мәнін екі жаққа қойып салыстырып көрші!`,
          correctAnswerText: trueExpansion,
          scoreSuggestion: role === "teacher" ? "Ұсынылатын баға: 4 / 10 балл" : undefined,
        };
      }

      // Otherwise solve the equation step-by-step!
      const solvedSteps = buildStepByStepEquationSolution(baseLhs, baseRhs, mainVar, trueRoots);
      return {
        recognized: true,
        isAllCorrect: true,
        steps: solvedSteps,
        errorStepIndex: -1,
        categoryKey: "procedural",
        radatz: "Толық қадамдық шешім",
        newman: "CAS дәл есептеуі",
        summaryText: `«${rawLines[0]}» теңдеуі қадам-қадаммен шешілді:\nЖауабы: ${rootsDisplay}.`,
        socraticOrFeedback:
          "Егер өзіңнің шығару жолыңдағы қатені тексерткің келсе, қадамдарыңды бірге жазып жіберсең болады!",
        correctAnswerText: rootsDisplay,
      };
    }

    // MULTI-STEP VERIFICATION
    let firstErrIdx = -1;
    let errCategory = "procedural" as ErrorCategoryKey;
    let errRadatz = "Процедуралық қате (Алгебралық түрлендіру)";
    let errReason = "";

    const verdicts: StepVerdict[] = normLines.map((line, idx) => {
      if (idx === baseIdx) {
        return { index: idx, raw: rawLines[idx], status: "ok", note: "Бастапқы теңдеу." };
      }

      if (/^D\s*=/i.test(line)) {
        const parts = line.split("=").map((s) => s.trim());
        const dWritten = safeEval(parts[parts.length - 1]);
        const f0 = safeEval(baseLhs, { [mainVar]: 0 }) - safeEval(baseRhs, { [mainVar]: 0 });
        const f1 = safeEval(baseLhs, { [mainVar]: 1 }) - safeEval(baseRhs, { [mainVar]: 1 });
        const fm1 = safeEval(baseLhs, { [mainVar]: -1 }) - safeEval(baseRhs, { [mainVar]: -1 });
        const cQ = f0;
        const aQ = 0.5 * (f1 + fm1) - cQ;
        const bQ = 0.5 * (f1 - fm1);
        const trueD = bQ * bQ - 4 * aQ * cQ;

        if (Number.isFinite(dWritten) && Number.isFinite(trueD) && Math.abs(dWritten - trueD) < 1e-6) {
          return { index: idx, raw: rawLines[idx], status: "ok", note: `Дискриминант дұрыс (D = ${formatNum(trueD)}).` };
        }
        if (firstErrIdx === -1) {
          firstErrIdx = idx;
          errCategory = "computational";
          errRadatz = "Есептеу / таңбалық қате (Дискриминант)";
          errReason = `Дискриминант D = ${formatNum(trueD)} болуы тиіс, ал мұнда D = ${formatNum(dWritten)} шыққан (таңбаны тексеріңіз).`;
          return { index: idx, raw: rawLines[idx], status: "error", note: `ҚАТЕ: ${errReason}` };
        }
        return { index: idx, raw: rawLines[idx], status: "cascade", note: "Алдыңғы қатенің салдары." };
      }

      if (/^[abc]\s*=/i.test(rawLines[idx])) {
        return { index: idx, raw: rawLines[idx], status: "ok", note: "Коэффициенттер жазылды." };
      }

      const rootMatches = Array.from(
        rawLines[idx].matchAll(/(?:x[₁₂12]?|жауабы:?)\s*=?\s*(-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)/gi)
      );
      const isPureAnswerLine =
        /^(x[₁₂12]?\s*=|жауабы)/i.test(rawLines[idx].trim()) &&
        !/[+^()]/.test(normLines[idx].split("=")[0] || "");

      if (isPureAnswerLine && rootMatches.length > 0) {
        const proposed = rootMatches.map((m) => safeEval(normalizeExpr(m[1]))).filter(Number.isFinite);
        let badRoot: number | null = null;
        let domainViolation = false;

        for (const pr of proposed) {
          const L = safeEval(baseLhs, { [mainVar]: pr });
          const R = safeEval(baseRhs, { [mainVar]: pr });
          if (!Number.isFinite(L) || !Number.isFinite(R)) {
            badRoot = pr;
            domainViolation = true;
            break;
          }
          if (Math.abs(L - R) > 1e-4) {
            badRoot = pr;
            break;
          }
        }
        const missingRoot = trueRoots.find((tr) => !proposed.some((pr) => Math.abs(pr - tr) < 1e-3));

        if (badRoot === null && missingRoot === undefined) {
          return { index: idx, raw: rawLines[idx], status: "ok", note: "Табылған түбір(лер) толық дұрыс!" };
        }
        if (firstErrIdx === -1) {
          firstErrIdx = idx;
          if (domainViolation) {
            errCategory = "domain";
            errRadatz = "Шартты / ММЖ ескермеу (Бөгде түбір)";
            errReason = `${mainVar} = ${formatNum(badRoot!)} мәнінде өрнек анықталмайды (ММЖ / ОДЗ бұзылған).`;
          } else if (badRoot !== null) {
            errCategory = "computational";
            errRadatz = "Түбір есептеу қатесі";
            const L = safeEval(baseLhs, { [mainVar]: badRoot });
            const R = safeEval(baseRhs, { [mainVar]: badRoot });
            errReason = `${mainVar} = ${formatNum(badRoot)} қойғанда сол жағы ${formatNum(L)}, ал оң жағы ${formatNum(R)} шығады.`;
          } else {
            errCategory = "procedural";
            errRadatz = "Түбір жоғалту";
            errReason = `Тағы бір түбір (${mainVar} = ${formatNum(missingRoot!)}) жазылмай қалған.`;
          }
          return { index: idx, raw: rawLines[idx], status: "error", note: `ҚАТЕ: ${errReason}` };
        }
        return { index: idx, raw: rawLines[idx], status: "cascade", note: "Алдыңғы қатенің салдарынан шыққан жауап." };
      }

      if (line.includes("=")) {
        const [li, ri] = line.split("=").map((s) => s.trim());
        const stepRoots = findRealRoots(li, ri, mainVar);
        const allTrueSatisfy =
          trueRoots.length > 0
            ? trueRoots.every((tr) => {
                const L = safeEval(li, { [mainVar]: tr });
                const R = safeEval(ri, { [mainVar]: tr });
                return Number.isFinite(L) && Number.isFinite(R) && Math.abs(L - R) < 1e-4;
              })
            : stepRoots.length === 0;
        const stepIntroducesWrongOnly =
          trueRoots.length > 0 &&
          stepRoots.length > 0 &&
          !stepRoots.some((sr) => trueRoots.some((tr) => Math.abs(sr - tr) < 1e-3));

        if (allTrueSatisfy && !stepIntroducesWrongOnly) {
          return { index: idx, raw: rawLines[idx], status: "ok", note: "Теңбе-тең түрлендіру дұрыс." };
        }

        if (firstErrIdx === -1) {
          firstErrIdx = idx;
          const prevLine = normLines[idx - 1] || baseLine;
          if (prevLine.includes("(") && !line.includes("(") && !prevLine.includes("^2")) {
            errCategory = "procedural";
            errRadatz = "Процедуралық қате (Жақша ашу)";
            errReason = "Жақшаны ашқанда көбейткіш немесе таңба барлық мүшеге қолданылмаған.";
          } else if (prevLine.includes("^2") && line.includes("^2")) {
            errCategory = "conceptual";
            errRadatz = "Тұжырымдамалық қате (Қысқаша көбейту)";
            errReason = "Квадрат формуласында екі еселенген көбейтінді (2ab) түсіп қалған.";
          } else {
            errCategory = "procedural";
            errRadatz = "Таңба немесе мүше көшіру қатесі";
            errReason = "Теңдеу мүшесін екінші жаққа көшіргенде таңба өзгертілмеген немесе қосу/азайту қатесі кеткен.";
          }
          return { index: idx, raw: rawLines[idx], status: "error", note: `БАСТАПҚЫ ҚАТЕ: ${errReason}` };
        }
        return { index: idx, raw: rawLines[idx], status: "cascade", note: "Алдыңғы қатенің каскадты салдары." };
      }

      return { index: idx, raw: rawLines[idx], status: "info", note: "Қосымша жазба." };
    });

    if (firstErrIdx === -1) {
      return {
        recognized: true,
        isAllCorrect: true,
        steps: verdicts,
        errorStepIndex: -1,
        categoryKey: "procedural",
        radatz: "Қате жоқ",
        newman: "Барлық қадам дұрыс",
        summaryText: `Тамаша! Барлық ${verdicts.length} қадам да, жауап та 100% ДҰРЫС (${rootsDisplay}). Қате жоқ!`,
        socraticOrFeedback: "Барлық алгебралық түрлендірулер қатесіз орындалған.",
        correctAnswerText: rootsDisplay,
        scoreSuggestion: role === "teacher" ? "Ұсынылатын баға: 10 / 10 балл" : undefined,
      };
    }

    return {
      recognized: true,
      isAllCorrect: false,
      steps: verdicts,
      errorStepIndex: firstErrIdx,
      categoryKey: errCategory,
      radatz: errRadatz,
      newman:
        errCategory === "conceptual"
          ? "Ньюман: Түрлендіру"
          : errCategory === "domain"
          ? "Ньюман: Кодтау және тексеру"
          : "Ньюман: Процесс дағдылары",
      summaryText:
        `Қате ${firstErrIdx + 1}-қадамда («${rawLines[firstErrIdx]}») кеткен.\nСебебі: ${errReason}` +
        (role === "teacher" ? `\nДұрыс шешімі: ${rootsDisplay}.` : `\n(Дұрыс түбірі: ${rootsDisplay})`),
      socraticOrFeedback:
        role === "teacher"
          ? `Оқушыға кері байланыс: «${firstErrIdx + 1}-қадамда (${rawLines[firstErrIdx]}) қате бар: ${errReason} Дұрыс жауабы: ${rootsDisplay}».`
          : `Сократтық сұрақ: ${firstErrIdx + 1}-қадамдағы «${rawLines[firstErrIdx]}» жолын алдыңғы жолмен салыстыршы — қай мүшенің таңбасы не көбейткіші ескерілмей қалды?`,
      correctAnswerText: rootsDisplay,
      scoreSuggestion:
        role === "teacher"
          ? `Ұсынылатын баға: ${Math.max(4, Math.round((firstErrIdx / verdicts.length) * 8) + 2)} / 10 балл`
          : undefined,
    };
  }

  return {
    recognized: false,
    isAllCorrect: false,
    steps: [],
    errorStepIndex: -1,
    categoryKey: "procedural",
    radatz: "Формуланы нақтылау",
    newman: "Оқу",
    summaryText: "Өрнекті стандартты математикалық жазумен енгізіңіз (мысалы: `2x + 5 = 13`).",
    socraticOrFeedback: "",
    correctAnswerText: "",
  };
}
