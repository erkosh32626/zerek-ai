import { PortalRole } from "./mathEngine";

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  imageUrl?: string;
  fileName?: string;
  timestamp: string;
  meta?: {
    errorStep?: string;
    taxonomy?: string;
    socratic?: string;
    scoreSuggestion?: string;
    stepBreakdown?: { raw: string; status: "ok" | "error" | "cascade" | "info"; note: string }[];
  };
}

export interface ChatThread {
  id: string;
  title: string;
  role: PortalRole;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface StudentAccount {
  id: string;
  role: "student";
  fullName: string;
  email: string;
  password: string;
  school: string;
  gradeClass: string; // e.g. "8А"
  joinedCodes: string[];
}

export interface TeacherAccount {
  id: string;
  role: "teacher";
  fullName: string;
  email: string;
  password: string;
  school: string;
  subject: string;
}

export interface StudentBioProfile {
  fullName: string;
  birthDate: string;
  school: string;
  gradeClass: string;
  teacherName: string;
  favoriteTopic: string;
  weakTopics: string;
  goal: string;
  hobby: string;
  bio: string;
}

export interface TeacherClassItem {
  id: string;
  teacherId: string;
  teacherName: string;
  name: string; // e.g. "8А"
  subject: string;
  room: string;
  code: string;
  schedule: string;
  accentGradient: string;
}

export interface HomeworkSubmission {
  studentId: string;
  studentName: string;
  solutionText: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  submittedAt: string;
  grade?: number;
  teacherFeedback?: string;
}

export interface HomeworkItem {
  id: string;
  classId: string;
  classCode: string;
  className: string;
  teacherName: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  submissions: HomeworkSubmission[];
}

const STUDENTS_DB = "eseptaldau_students_v3";
const TEACHERS_DB = "eseptaldau_teachers_v3";
const ACTIVE_STUDENT_KEY = "eseptaldau_active_student_v3";
const ACTIVE_TEACHER_KEY = "eseptaldau_active_teacher_v3";
const CLASSES_DB = "eseptaldau_classes_v3";
const HOMEWORKS_DB = "eseptaldau_homeworks_v3";

const GRADIENTS = [
  "linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)",
  "linear-gradient(135deg, #5b21b6 0%, #9333ea 100%)",
  "linear-gradient(135deg, #6d28d9 0%, #a855f7 100%)",
  "linear-gradient(135deg, #3b0764 0%, #7e22ce 100%)",
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/* ==================== AUTHENTICATION (STUDENT & TEACHER SEPARATE) ==================== */
export function getAllStudents(): StudentAccount[] {
  return readJson<StudentAccount[]>(STUDENTS_DB, []);
}

export function getAllTeachers(): TeacherAccount[] {
  return readJson<TeacherAccount[]>(TEACHERS_DB, []);
}

export function getActiveStudent(): StudentAccount | null {
  return readJson<StudentAccount | null>(ACTIVE_STUDENT_KEY, null);
}

export function getActiveTeacher(): TeacherAccount | null {
  return readJson<TeacherAccount | null>(ACTIVE_TEACHER_KEY, null);
}

export function registerStudent(data: {
  fullName: string;
  email: string;
  password: string;
  school: string;
  gradeClass: string;
  classCode?: string;
}): { account?: StudentAccount; error?: string } {
  const email = data.email.trim().toLowerCase();
  if (!data.fullName.trim()) return { error: "Аты-жөніңізді толық жазыңыз." };
  if (!email || data.password.length < 4) {
    return { error: "Логин/Email және кемінде 4 таңбалы құпиясөз енгізіңіз." };
  }
  const list = getAllStudents();
  if (list.some((s) => s.email === email)) {
    return { error: "Бұл логин/email тіркелген. «Кіру» бөлімін таңдаңыз." };
  }
  const cleanClass = data.gradeClass.trim().toUpperCase();
  const account: StudentAccount = {
    id: "stu_" + Date.now().toString(36),
    role: "student",
    fullName: data.fullName.trim(),
    email,
    password: data.password,
    school: data.school.trim() || "Жалпы білім беретін мектеп",
    gradeClass: cleanClass || "8А",
    joinedCodes: data.classCode?.trim() ? [data.classCode.trim().toLowerCase()] : [],
  };
  const next = [...list, account];
  localStorage.setItem(STUDENTS_DB, JSON.stringify(next));
  localStorage.setItem(ACTIVE_STUDENT_KEY, JSON.stringify(account));
  return { account };
}

export function loginStudent(emailRaw: string, password: string): { account?: StudentAccount; error?: string } {
  const email = emailRaw.trim().toLowerCase();
  const found = getAllStudents().find((s) => s.email === email && s.password === password);
  if (!found) return { error: "Логин/Email немесе құпиясөз қате (алдымен тіркеліңіз)." };
  localStorage.setItem(ACTIVE_STUDENT_KEY, JSON.stringify(found));
  return { account: found };
}

export function logoutStudent() {
  localStorage.removeItem(ACTIVE_STUDENT_KEY);
}

export function joinClassByCode(studentId: string, codeRaw: string): { updated?: StudentAccount; error?: string } {
  const code = codeRaw.trim().toLowerCase();
  if (!code) return { error: "Сынып кодын жазыңыз." };
  const classes = loadAllClasses();
  const target = classes.find((c) => c.code.toLowerCase() === code);
  if (!target) return { error: "Мұндай кодпен сынып табылмады." };

  const students = getAllStudents();
  let updatedAcc: StudentAccount | undefined;
  const next = students.map((s) => {
    if (s.id !== studentId) return s;
    const codes = Array.from(new Set([...s.joinedCodes, code]));
    updatedAcc = { ...s, joinedCodes: codes };
    return updatedAcc;
  });
  localStorage.setItem(STUDENTS_DB, JSON.stringify(next));
  if (updatedAcc) localStorage.setItem(ACTIVE_STUDENT_KEY, JSON.stringify(updatedAcc));
  return { updated: updatedAcc };
}

export function registerTeacher(data: {
  fullName: string;
  email: string;
  password: string;
  school: string;
  subject: string;
}): { account?: TeacherAccount; error?: string } {
  const email = data.email.trim().toLowerCase();
  if (!data.fullName.trim()) return { error: "Аты-жөніңізді толық жазыңыз." };
  if (!email || data.password.length < 4) {
    return { error: "Логин/Email және кемінде 4 таңбалы құпиясөз енгізіңіз." };
  }
  const list = getAllTeachers();
  if (list.some((t) => t.email === email)) {
    return { error: "Бұл логин/email тіркелген. «Кіру» бөлімін таңдаңыз." };
  }
  const account: TeacherAccount = {
    id: "tch_" + Date.now().toString(36),
    role: "teacher",
    fullName: data.fullName.trim(),
    email,
    password: data.password,
    school: data.school.trim() || "Жалпы білім беретін мектеп",
    subject: data.subject.trim() || "Математика",
  };
  const next = [...list, account];
  localStorage.setItem(TEACHERS_DB, JSON.stringify(next));
  localStorage.setItem(ACTIVE_TEACHER_KEY, JSON.stringify(account));
  return { account };
}

export function loginTeacher(emailRaw: string, password: string): { account?: TeacherAccount; error?: string } {
  const email = emailRaw.trim().toLowerCase();
  const found = getAllTeachers().find((t) => t.email === email && t.password === password);
  if (!found) return { error: "Логин/Email немесе құпиясөз қате (алдымен тіркеліңіз)." };
  localStorage.setItem(ACTIVE_TEACHER_KEY, JSON.stringify(found));
  return { account: found };
}

export function logoutTeacher() {
  localStorage.removeItem(ACTIVE_TEACHER_KEY);
}

/* ==================== STUDENT BIOGRAPHY (PER LOGGED-IN STUDENT) ==================== */
export function loadStudentBio(student: StudentAccount): StudentBioProfile {
  const fallback: StudentBioProfile = {
    fullName: student.fullName,
    birthDate: "",
    school: student.school,
    gradeClass: student.gradeClass,
    teacherName: "",
    favoriteTopic: "",
    weakTopics: "",
    goal: "",
    hobby: "",
    bio: "",
  };
  try {
    const raw = localStorage.getItem(`eseptaldau_bio_${student.id}`);
    if (raw) return { ...fallback, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return fallback;
}

export function saveStudentBio(studentId: string, bio: StudentBioProfile) {
  localStorage.setItem(`eseptaldau_bio_${studentId}`, JSON.stringify(bio));
}

/* ==================== TEACHER CLASSES & GOOGLE CLASSROOM HOMEWORKS ==================== */
export function loadAllClasses(): TeacherClassItem[] {
  return readJson<TeacherClassItem[]>(CLASSES_DB, []);
}

export function saveAllClasses(classes: TeacherClassItem[]) {
  localStorage.setItem(CLASSES_DB, JSON.stringify(classes));
}

export function createClassForTeacher(
  teacher: TeacherAccount,
  params: { name: string; subject: string; room: string; schedule: string }
): TeacherClassItem {
  const all = loadAllClasses();
  const cleanName = params.name.trim().toUpperCase();
  const item: TeacherClassItem = {
    id: "cls_" + Date.now().toString(36),
    teacherId: teacher.id,
    teacherName: teacher.fullName,
    name: cleanName,
    subject: params.subject.trim() || teacher.subject,
    room: params.room.trim() || "Кабинет",
    code: Math.random().toString(36).slice(2, 8),
    schedule: params.schedule.trim() || "Дс, Ср, Жм",
    accentGradient: GRADIENTS[all.length % GRADIENTS.length],
  };
  saveAllClasses([item, ...all]);
  return item;
}

export function getStudentsInClass(cls: TeacherClassItem): StudentAccount[] {
  const targetGrade = cls.name.replace(/[^0-9А-ЯA-ZӘІҢҒҮҰҚӨҺ]/gi, "").toUpperCase();
  return getAllStudents().filter((s) => {
    const sGrade = s.gradeClass.replace(/[^0-9А-ЯA-ZӘІҢҒҮҰҚӨҺ]/gi, "").toUpperCase();
    return (
      s.joinedCodes.includes(cls.code.toLowerCase()) ||
      (targetGrade && sGrade === targetGrade)
    );
  });
}

export function loadHomeworks(): HomeworkItem[] {
  return readJson<HomeworkItem[]>(HOMEWORKS_DB, []);
}

export function saveHomeworks(items: HomeworkItem[]) {
  localStorage.setItem(HOMEWORKS_DB, JSON.stringify(items));
}

export function getHomeworksForStudent(student: StudentAccount): HomeworkItem[] {
  const allClasses = loadAllClasses();
  const sGrade = student.gradeClass.replace(/[^0-9А-ЯA-ZӘІҢҒҮҰҚӨҺ]/gi, "").toUpperCase();
  const matchingClassIds = new Set(
    allClasses
      .filter((c) => {
        const cGrade = c.name.replace(/[^0-9А-ЯA-ZӘІҢҒҮҰҚӨҺ]/gi, "").toUpperCase();
        return (
          student.joinedCodes.includes(c.code.toLowerCase()) ||
          (sGrade && cGrade === sGrade)
        );
      })
      .map((c) => c.id)
  );
  return loadHomeworks().filter((hw) => matchingClassIds.has(hw.classId));
}

/* ==================== CHAT THREADS PER USER ==================== */
export function loadChatThreads(userId: string): ChatThread[] {
  return readJson<ChatThread[]>(`eseptaldau_threads_v3_${userId}`, []);
}

export function saveChatThreads(userId: string, threads: ChatThread[]) {
  const key = `eseptaldau_threads_v3_${userId}`;
  try {
    localStorage.setItem(key, JSON.stringify(threads));
    return;
  } catch {
    // localStorage 5MB quota exceeded (usually from multiple high-res phone photos).
    // Strip heavy base64 images from older messages while preserving all chat text!
  }
  try {
    const slimmed = threads.slice(0, 20).map((t, ti) => ({
      ...t,
      messages: t.messages.map((m, mi) =>
        ti === 0 && mi >= t.messages.length - 2 ? m : { ...m, imageUrl: undefined }
      ),
    }));
    localStorage.setItem(key, JSON.stringify(slimmed));
    return;
  } catch {
    // If still too large, strip all imageUrl blobs from persisted history.
  }
  try {
    const textOnly = threads.slice(0, 15).map((t) => ({
      ...t,
      messages: t.messages.map((m) => ({ ...m, imageUrl: undefined })),
    }));
    localStorage.setItem(key, JSON.stringify(textOnly));
  } catch {
    // Ignore storage error so UI never freezes.
  }
}

/* ==================== BACKEND GEMINI CALL (/api/chat) ==================== */
export async function callBackendGemini(params: {
  systemInstruction: string;
  text: string;
  imageDataUrl?: string | null;
}): Promise<{ text?: string; error?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);
  try {
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: params.systemInstruction,
        text: params.text,
        imageDataUrl: params.imageDataUrl || undefined,
      }),
    });
    const rawText = await resp.text();
    let data: { text?: string; error?: string } = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      return { error: `Сервер жауабы (${resp.status})` };
    }
    if (!resp.ok || data.error) {
      return { error: data.error || `HTTP ${resp.status}` };
    }
    return { text: data.text };
  } catch (err: any) {
    return { error: err?.name === "AbortError" ? "Уақыт шегі асты" : err?.message || "Желі қатесі" };
  } finally {
    window.clearTimeout(timer);
  }
}
