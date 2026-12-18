import React, { useEffect, useRef, useState } from "react";
import {
  callBackendGemini,
  ChatThread,
  createClassForTeacher,
  getActiveStudent,
  getActiveTeacher,
  getHomeworksForStudent,
  getStudentsInClass,
  HomeworkItem,
  HomeworkSubmission,
  joinClassByCode,
  loadAllClasses,
  loadChatThreads,
  loadHomeworks,
  loadStudentBio,
  loginStudent,
  loginTeacher,
  logoutStudent,
  logoutTeacher,
  registerStudent,
  registerTeacher,
  saveChatThreads,
  saveHomeworks,
  saveStudentBio,
  StudentAccount,
  StudentBioProfile,
  TeacherAccount,
  TeacherClassItem,
} from "./classroomStore";
import { GeminiMathChat } from "./components/GeminiMathChat";
import {
  IconBook,
  IconCheckSquare,
  IconEye,
  IconPaperclip,
  IconPlus,
  IconSidebar,
  IconSpark,
  IconTrash,
  IconUser,
  IconUsers,
} from "./components/Icons";
import { LivingMathPet, PetCreatureSVG } from "./components/LivingMathPet";
import { Math3DBackground } from "./components/Math3DBackground";
import { CURRICULUM_5_11, CurriculumTopic } from "./curriculum";
import { analyzeMathSubmission } from "./mathEngine";

type RouteView = "gateway" | "student" | "teacher";
type StudentTab = "chat" | "homework" | "curriculum" | "bio";
type TeacherTab = "classes" | "chat";
type ThemeMode = "violet" | "dark" | "contrast";
type FontScale = 100 | 115 | 130;

function readInitialRoute(): RouteView {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.startsWith("/student") || hash.includes("student")) return "student";
  if (path.startsWith("/teacher") || hash.includes("teacher")) return "teacher";
  return "gateway";
}

/** Compact Chat History subsection rendered directly UNDER "ЖИ Чат · Фото тексеру" in the Left Sidebar */
function SidebarChatSublist({
  threads,
  activeThreadId,
  onNewChat,
  onSelectThread,
  onDeleteThread,
}: {
  threads: ChatThread[];
  activeThreadId: string;
  onNewChat: () => void;
  onSelectThread: (id: string) => void;
  onDeleteThread: (id: string) => void;
}) {
  return (
    <div className="sidebar-history-sub">
      <button type="button" className="sub-new-chat-btn" onClick={onNewChat}>
        <IconPlus size={13} />
        <span>Жаңа сұхбат</span>
      </button>

      {threads.length === 0 ? (
        <div className="sub-empty">Ашылған чаттар осында тұрады</div>
      ) : (
        <div className="sub-thread-list">
          {threads.map((t) => (
            <div
              key={t.id}
              className={`sub-thread-item ${t.id === activeThreadId ? "active" : ""}`}
              onClick={() => onSelectThread(t.id)}
              title={t.title}
            >
              <span className="sub-thread-title">{t.title}</span>
              <button
                type="button"
                className="sub-thread-del"
                aria-label="Чатты өшіру"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteThread(t.id);
                }}
              >
                <IconTrash size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => readInitialRoute());
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Authenticated sessions
  const [student, setStudent] = useState<StudentAccount | null>(() => getActiveStudent());
  const [teacher, setTeacher] = useState<TeacherAccount | null>(() => getActiveTeacher());

  // Lifted Chat Threads per active portal user so Sidebar directly shows & switches them
  const [studentThreads, setStudentThreads] = useState<ChatThread[]>([]);
  const [activeStudentThreadId, setActiveStudentThreadId] = useState<string>("");
  const [teacherThreads, setTeacherThreads] = useState<ChatThread[]>([]);
  const [activeTeacherThreadId, setActiveTeacherThreadId] = useState<string>("");

  // Student Auth Form State
  const [stuAuthMode, setStuAuthMode] = useState<"register" | "login">("register");
  const [stuName, setStuName] = useState("");
  const [stuSchool, setStuSchool] = useState("");
  const [stuGrade, setStuGrade] = useState("8А");
  const [stuCode, setStuCode] = useState("");
  const [stuEmail, setStuEmail] = useState("");
  const [stuPass, setStuPass] = useState("");
  const [stuAuthErr, setStuAuthErr] = useState("");

  // Teacher Auth Form State
  const [tchAuthMode, setTchAuthMode] = useState<"register" | "login">("register");
  const [tchName, setTchName] = useState("");
  const [tchSchool, setTchSchool] = useState("");
  const [tchSubject, setTchSubject] = useState("Математика және Алгебра");
  const [tchEmail, setTchEmail] = useState("");
  const [tchPass, setTchPass] = useState("");
  const [tchAuthErr, setTchAuthErr] = useState("");

  // Student Portal Tabs & State
  const [studentTab, setStudentTab] = useState<StudentTab>("chat");
  const [bio, setBio] = useState<StudentBioProfile | null>(null);
  const [bioSavedToast, setBioSavedToast] = useState<boolean>(false);
  const [joinCodeInput, setJoinCodeInput] = useState<string>("");
  const [joinMsg, setJoinMsg] = useState<string>("");

  // Teacher Portal Tabs & State
  const [teacherTab, setTeacherTab] = useState<TeacherTab>("classes");
  const [allClasses, setAllClasses] = useState<TeacherClassItem[]>(() => loadAllClasses());
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [newClassModal, setNewClassModal] = useState<boolean>(false);
  const [newClassName, setNewClassName] = useState<string>("");
  const [newClassSubj, setNewClassSubj] = useState<string>("Алгебра");
  const [newClassRoom, setNewClassRoom] = useState<string>("308-кабинет");
  const [newClassSched, setNewClassSched] = useState<string>("Дс, Ср, Жм · 09:00");

  // Shared Google Classroom Homeworks
  const [allHomeworks, setAllHomeworks] = useState<HomeworkItem[]>(() => loadHomeworks());
  const [activeHwId, setActiveHwId] = useState<string>("");
  const [hwSolutionText, setHwSolutionText] = useState<string>("");
  const [hwFileName, setHwFileName] = useState<string>("");
  const [hwFileData, setHwFileData] = useState<string>("");
  const [hwSelfCheckNote, setHwSelfCheckNote] = useState<string>("");
  const hwFileRef = useRef<HTMLInputElement | null>(null);

  // Teacher posting & grading homework
  const [newHwTitle, setNewHwTitle] = useState<string>("");
  const [newHwDesc, setNewHwDesc] = useState<string>("");
  const [newHwDue, setNewHwDue] = useState<string>("20 желтоқсан, 18:00");
  const [gradeInputs, setGradeInputs] = useState<Record<string, { score: string; comment: string }>>({});
  const [gradingBusyKey, setGradingBusyKey] = useState<string>("");

  // 5-11 Curriculum
  const [selectedGrade, setSelectedGrade] = useState<number | "ALL">("ALL");
  const [importanceFilter, setImportanceFilter] = useState<"ALL" | "high" | "medium">("ALL");
  const [inspectedTopic, setInspectedTopic] = useState<CurriculumTopic | null>(null);
  const [chatSeedPrompt, setChatSeedPrompt] = useState<string>("");

  // Accessibility right-edge dock + Dismissible Pet state
  const [a11yOpen, setA11yOpen] = useState<boolean>(false);
  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem("eseptaldau_theme") as ThemeMode) || "violet"
  );
  const [fontScale, setFontScale] = useState<FontScale>(
    () => (Number(localStorage.getItem("eseptaldau_font")) as FontScale) || 100
  );
  const [pauseMotion, setPauseMotion] = useState<boolean>(false);
  const [petVisible, setPetVisible] = useState<boolean>(() => {
    if (localStorage.getItem("eseptaldau_pet_hidden") === "1") return false;
    return window.innerWidth >= 768; // pop-up on desktop, non-blocking on phones unless enabled
  });

  function dismissPet() {
    setPetVisible(false);
    localStorage.setItem("eseptaldau_pet_hidden", "1");
  }

  function togglePet() {
    setPetVisible((prev) => {
      const next = !prev;
      localStorage.setItem("eseptaldau_pet_hidden", next ? "0" : "1");
      return next;
    });
  }

  function navigateTo(next: RouteView) {
    const url = next === "student" ? "/student" : next === "teacher" ? "/teacher" : "/";
    window.history.pushState({}, "", url);
    setRoute(next);
    setMobileMenuOpen(false);
  }

  useEffect(() => {
    if (student) {
      setBio(loadStudentBio(student));
      const ths = loadChatThreads(student.id);
      setStudentThreads(ths);
      setActiveStudentThreadId(ths[0]?.id || "");
    } else {
      setBio(null);
      setStudentThreads([]);
      setActiveStudentThreadId("");
    }
  }, [student]);

  useEffect(() => {
    if (teacher) {
      const ths = loadChatThreads(teacher.id);
      setTeacherThreads(ths);
      setActiveTeacherThreadId(ths[0]?.id || "");
    } else {
      setTeacherThreads([]);
      setActiveTeacherThreadId("");
    }
  }, [teacher]);

  useEffect(() => {
    const onPop = () => setRoute(readInitialRoute());
    const onStorage = () => {
      setAllClasses(loadAllClasses());
      setAllHomeworks(loadHomeworks());
      setStudent(getActiveStudent());
      setTeacher(getActiveTeacher());
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("eseptaldau_theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
    localStorage.setItem("eseptaldau_font", String(fontScale));
  }, [fontScale]);

  /* ==================== AUTH HANDLERS ==================== */
  function handleStudentAuth(e: React.FormEvent) {
    e.preventDefault();
    setStuAuthErr("");
    if (stuAuthMode === "register") {
      const res = registerStudent({
        fullName: stuName,
        email: stuEmail,
        password: stuPass,
        school: stuSchool,
        gradeClass: stuGrade,
        classCode: stuCode,
      });
      if (res.error) {
        setStuAuthErr(res.error);
        return;
      }
      if (res.account) setStudent(res.account);
    } else {
      const res = loginStudent(stuEmail, stuPass);
      if (res.error) {
        setStuAuthErr(res.error);
        return;
      }
      if (res.account) setStudent(res.account);
    }
  }

  function handleTeacherAuth(e: React.FormEvent) {
    e.preventDefault();
    setTchAuthErr("");
    if (tchAuthMode === "register") {
      const res = registerTeacher({
        fullName: tchName,
        email: tchEmail,
        password: tchPass,
        school: tchSchool,
        subject: tchSubject,
      });
      if (res.error) {
        setTchAuthErr(res.error);
        return;
      }
      if (res.account) setTeacher(res.account);
    } else {
      const res = loginTeacher(tchEmail, tchPass);
      if (res.error) {
        setTchAuthErr(res.error);
        return;
      }
      if (res.account) setTeacher(res.account);
    }
  }

  /* ==================== CLASSROOM & HOMEWORK HANDLERS ==================== */
  const studentHomeworks = student ? getHomeworksForStudent(student) : [];
  const activeHw =
    studentHomeworks.find((h) => h.id === activeHwId) || studentHomeworks[0] || null;
  const mySubmission =
    activeHw && student
      ? activeHw.submissions.find((s) => s.studentId === student.id)
      : undefined;

  function selectHomeworkForStudent(hw: HomeworkItem) {
    setActiveHwId(hw.id);
    const sub = student ? hw.submissions.find((s) => s.studentId === student.id) : undefined;
    setHwSolutionText(sub?.solutionText || "");
    setHwFileName(sub?.attachmentName || "");
    setHwFileData(sub?.attachmentDataUrl || "");
    setHwSelfCheckNote("");
  }

  function handleHwAttachment(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setHwFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => setHwFileData(String(reader.result));
    reader.readAsDataURL(f);
    e.target.value = "";
  }

  function turnInHomework() {
    if (!activeHw || !student) return;
    if (!hwSolutionText.trim() && !hwFileName) return;

    const newSub: HomeworkSubmission = {
      studentId: student.id,
      studentName: student.fullName,
      solutionText: hwSolutionText.trim() || "Файлмен тапсырылды",
      attachmentName: hwFileName || undefined,
      attachmentDataUrl: hwFileData || undefined,
      submittedAt: new Date().toLocaleTimeString("kk-KZ", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const updated = loadHomeworks().map((h) => {
      if (h.id !== activeHw.id) return h;
      const others = h.submissions.filter((s) => s.studentId !== student.id);
      return { ...h, submissions: [newSub, ...others] };
    });
    saveHomeworks(updated);
    setAllHomeworks(updated);
  }

  function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!teacher || !newClassName.trim()) return;
    createClassForTeacher(teacher, {
      name: newClassName,
      subject: newClassSubj,
      room: newClassRoom,
      schedule: newClassSched,
    });
    setAllClasses(loadAllClasses());
    setNewClassName("");
    setNewClassModal(false);
  }

  function publishHomework(classObj: TeacherClassItem) {
    if (!teacher || !newHwTitle.trim()) return;
    const item: HomeworkItem = {
      id: "hw_" + Date.now().toString(36),
      classId: classObj.id,
      classCode: classObj.code,
      className: `${classObj.name} · ${classObj.subject}`,
      teacherName: teacher.fullName,
      title: newHwTitle.trim(),
      description:
        newHwDesc.trim() || "Есепті қадамдап шығарып, дәптер фотосын жүктеңіз.",
      dueDate: newHwDue,
      maxScore: 10,
      submissions: [],
    };
    const next = [item, ...loadHomeworks()];
    saveHomeworks(next);
    setAllHomeworks(next);
    setNewHwTitle("");
    setNewHwDesc("");
  }

  async function gradeSubmission(
    hw: HomeworkItem,
    sub: HomeworkSubmission,
    aiAuto: boolean
  ) {
    const key = `${hw.id}_${sub.studentId}`;
    let scoreNum = Number(gradeInputs[key]?.score ?? sub.grade ?? 9);
    let commentText = gradeInputs[key]?.comment ?? sub.teacherFeedback ?? "Тексерілді.";

    if (aiAuto) {
      setGradingBusyKey(key);
      const aiRes = await callBackendGemini({
        systemInstruction:
          "Сен математика мұғалімінің тексеруші көмекшісісің. Оқушының үй жұмысын тексеріп, қысқаша 2-3 сөйлеммен қатесі бар-жоғын және неше балл (0-10) лайық екенін таза қазақша жаз (LaTeX белгілерінсіз).",
        text: `Тапсырма: ${hw.title} (${hw.description})\nОқушы шешімі: ${sub.solutionText}`,
        imageDataUrl: sub.attachmentDataUrl,
      });

      const cas = analyzeMathSubmission(sub.solutionText, "teacher");
      scoreNum = cas.recognized ? (cas.isAllCorrect ? 10 : 7) : 9;
      commentText = aiRes.text || cas.summaryText;
      setGradeInputs((prev) => ({
        ...prev,
        [key]: { score: String(scoreNum), comment: commentText },
      }));
      setGradingBusyKey("");
    }

    const next = loadHomeworks().map((item) => {
      if (item.id !== hw.id) return item;
      return {
        ...item,
        submissions: item.submissions.map((s) =>
          s.studentId === sub.studentId
            ? {
                ...s,
                grade: Math.max(0, Math.min(10, scoreNum)),
                teacherFeedback: commentText,
              }
            : s
        ),
      };
    });
    saveHomeworks(next);
    setAllHomeworks(next);
  }

  const filteredTopics = CURRICULUM_5_11.filter(
    (t) =>
      (selectedGrade === "ALL" || t.grade === selectedGrade) &&
      (importanceFilter === "ALL" || t.importance === importanceFilter)
  );

  const teacherClasses = teacher
    ? allClasses.filter((c) => c.teacherId === teacher.id)
    : [];
  const selectedClass =
    teacherClasses.find((c) => c.id === selectedClassId) || null;

  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
      <Math3DBackground paused={pauseMotion} highContrast={theme === "contrast"} />

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Right-Edge Compact Accessibility Dock */}
      <aside className="a11y-dock" aria-label="Көру қабілетіне бейімдеу">
        {a11yOpen && (
          <div className="a11y-panel">
            <div>
              <div className="a11y-group-label">Мәтін өлшемі</div>
              <div className="a11y-cells">
                {([100, 115, 130] as FontScale[]).map((sz, i) => (
                  <button
                    key={sz}
                    className={`a11y-cell ${fontScale === sz ? "active" : ""}`}
                    onClick={() => setFontScale(sz)}
                  >
                    {["A", "A+", "A++"][i]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="a11y-group-label">Түс және контраст</div>
              <div className="a11y-cells">
                <button
                  className={`a11y-cell ${theme === "violet" ? "active" : ""}`}
                  onClick={() => setTheme("violet")}
                >
                  Күлгін
                </button>
                <button
                  className={`a11y-cell ${theme === "dark" ? "active" : ""}`}
                  onClick={() => setTheme("dark")}
                >
                  Түнгі
                </button>
                <button
                  className={`a11y-cell ${theme === "contrast" ? "active" : ""}`}
                  onClick={() => setTheme("contrast")}
                >
                  Жоғары
                </button>
              </div>
            </div>
            <button className="a11y-cell" onClick={() => setPauseMotion((v) => !v)}>
              {pauseMotion ? "Қар мен 3D қосу" : "Қар/қозғалысты тоқтату"}
            </button>
            <button className="a11y-cell" onClick={togglePet}>
              {petVisible ? "Зерек питомецін жасыру" : "Зерек питомецін көрсету"}
            </button>
          </div>
        )}
        <button
          className="a11y-trigger"
          onClick={() => setA11yOpen((v) => !v)}
          title="Мәтін өлшемі мен түсін өзгерту"
          aria-expanded={a11yOpen}
        >
          <IconEye size={16} />
          <span>Аа</span>
        </button>
      </aside>

      {/* Dismissible Pop-up Living AI Pet (disappears cleanly when × is clicked!) */}
      <LivingMathPet
        paused={pauseMotion}
        visible={petVisible}
        onDismiss={dismissPet}
        onOpenChat={() => {
          if (route === "student" && student) setStudentTab("chat");
          else if (route === "teacher" && teacher) setTeacherTab("chat");
        }}
      />

      {/* ==================== 1. GATEWAY PAGE (/) ==================== */}
      {route === "gateway" && (
        <div className="gateway-wrap">
          <div className="gateway-hero">
            <PetCreatureSVG eyeX={0} eyeY={0} blink={false} excited={true} size={108} />
            <h1>Zerek AI</h1>
            <p>
              Оқушылардың математикалық қателерін талдайтын, үй жұмыстарын басқаратын және кез келген
              есепті дәл шешетін интеллектуалды платформа
            </p>
          </div>

          <div className="gateway-cards">
            <article className="portal-choice-card">
              <span className="portal-url-tag">/student · Оқушы сайты</span>
              <h2>Оқушы порталы</h2>
              <p>
                Тіркеліп өз кабинетіңізді ашыңыз: жеке биография мен анкета, сынып кодымен үй
                жұмыстарын тапсыру, 5–11 сынып тақырыптары және Zerek (Зерек) AI чат-боты.
              </p>
              <div style={{ marginTop: "auto", display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="btn-violet" onClick={() => navigateTo("student")}>
                  {student ? `Кіру (${student.fullName}) →` : "Оқушы ретінде тіркелу / кіру →"}
                </button>
              </div>
            </article>

            <article className="portal-choice-card">
              <span className="portal-url-tag">/teacher · Мұғалім сайты</span>
              <h2>Мұғалім порталы</h2>
              <p>
                Тіркеліп өзіңіз сабақ беретін сыныптарды ашыңыз, оқушыларға үй жұмысын жариялаңыз
                және тапсырылған дәптер фотолары мен шешімдерді ЖИ-мен тексеріңіз.
              </p>
              <div style={{ marginTop: "auto", display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="btn-violet" onClick={() => navigateTo("teacher")}>
                  {teacher ? `Кіру (${teacher.fullName}) →` : "Мұғалім ретінде тіркелу / кіру →"}
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      {/* ==================== 2A. STUDENT AUTH GATE ==================== */}
      {route === "student" && !student && (
        <div className="gateway-wrap">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="topic-top" style={{ marginBottom: 10 }}>
              <span className="portal-url-tag">Оқушы порталы · /student</span>
              <button className="btn-ghost-sm" onClick={() => navigateTo("gateway")}>
                ← Артқа
              </button>
            </div>
            <h3>{stuAuthMode === "register" ? "Оқушы ретінде тіркелу" : "Оқушы кабинетіне кіру"}</h3>

            <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
              <button
                type="button"
                className={`grade-tab ${stuAuthMode === "register" ? "active" : ""}`}
                onClick={() => {
                  setStuAuthMode("register");
                  setStuAuthErr("");
                }}
              >
                Тіркелу
              </button>
              <button
                type="button"
                className={`grade-tab ${stuAuthMode === "login" ? "active" : ""}`}
                onClick={() => {
                  setStuAuthMode("login");
                  setStuAuthErr("");
                }}
              >
                Кіру
              </button>
            </div>

            <form onSubmit={handleStudentAuth}>
              {stuAuthMode === "register" && (
                <>
                  <div className="form-field">
                    <label>Аты-жөніңіз *</label>
                    <input
                      required
                      value={stuName}
                      onChange={(e) => setStuName(e.target.value)}
                      placeholder="Өз аты-жөніңізді жазыңыз"
                    />
                  </div>
                  <div className="bio-grid">
                    <div className="form-field">
                      <label>Сыныбыңыз (5–11) *</label>
                      <input
                        required
                        value={stuGrade}
                        onChange={(e) => setStuGrade(e.target.value)}
                        placeholder="Мысалы: 8А"
                      />
                    </div>
                    <div className="form-field">
                      <label>Сынып коды (бар болса)</label>
                      <input
                        value={stuCode}
                        onChange={(e) => setStuCode(e.target.value)}
                        placeholder="Мұғалім берген код"
                      />
                    </div>
                  </div>
                  <div className="form-field">
                    <label>Мектебіңіз *</label>
                    <input
                      required
                      value={stuSchool}
                      onChange={(e) => setStuSchool(e.target.value)}
                      placeholder="Мысалы: №15 мектеп-лицей"
                    />
                  </div>
                </>
              )}

              <div className="form-field">
                <label>Логин немесе Email *</label>
                <input
                  required
                  value={stuEmail}
                  onChange={(e) => setStuEmail(e.target.value)}
                  placeholder="student@mail.kz немесе логин"
                />
              </div>
              <div className="form-field">
                <label>Құпиясөз *</label>
                <input
                  type="password"
                  required
                  value={stuPass}
                  onChange={(e) => setStuPass(e.target.value)}
                  placeholder="Кемінде 4 таңба"
                />
              </div>

              {stuAuthErr && <p className="modal-warn">{stuAuthErr}</p>}

              <button
                type="submit"
                className="btn-violet"
                style={{ width: "100%", justifyContent: "center" }}
              >
                {stuAuthMode === "register" ? "Тіркеліп кіру" : "Кабинетке кіру"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 2B. AUTHENTICATED STUDENT WEBSITE (/student) ==================== */}
      {route === "student" && student && (
        <>
          <aside
            className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}
            aria-label="Оқушы мәзірі"
          >
            <div className="brand-bar">
              {(!collapsed || mobileMenuOpen) && (
                <div className="brand-id">
                  <div className="brand-mark brand-mark-owl">
                    <img src="/zerek-owl.png" alt="Zerek" />
                  </div>
                  <div className="brand-text">
                    <strong>Zerek AI</strong>
                    <small>Оқушы · {student.gradeClass}</small>
                  </div>
                </div>
              )}
              <button
                className="collapse-btn"
                onClick={() => {
                  if (window.innerWidth <= 768) setMobileMenuOpen(false);
                  else setCollapsed((v) => !v);
                }}
                aria-label="Мәзірді жинау немесе ашу"
              >
                <IconSidebar size={17} />
              </button>
            </div>

            <nav className="side-nav">
              <button
                className={studentTab === "chat" ? "active" : ""}
                onClick={() => {
                  setStudentTab("chat");
                  setMobileMenuOpen(false);
                }}
              >
                <IconSpark size={18} />
                {(!collapsed || mobileMenuOpen) && <span>ЖИ Чат · Фото тексеру</span>}
              </button>

              {/* Compact Chat History subsection right underneath ЖИ Чат */}
              {(!collapsed || mobileMenuOpen) && (
                <SidebarChatSublist
                  threads={studentThreads}
                  activeThreadId={activeStudentThreadId}
                  onNewChat={() => {
                    setStudentTab("chat");
                    setActiveStudentThreadId("");
                    setMobileMenuOpen(false);
                  }}
                  onSelectThread={(id) => {
                    setStudentTab("chat");
                    setActiveStudentThreadId(id);
                    setMobileMenuOpen(false);
                  }}
                  onDeleteThread={(id) => {
                    const updated = studentThreads.filter((t) => t.id !== id);
                    setStudentThreads(updated);
                    saveChatThreads(student.id, updated);
                    if (activeStudentThreadId === id) {
                      setActiveStudentThreadId(updated[0]?.id || "");
                    }
                  }}
                />
              )}

              <button
                className={studentTab === "homework" ? "active" : ""}
                onClick={() => {
                  setStudentTab("homework");
                  setMobileMenuOpen(false);
                }}
              >
                <IconCheckSquare size={18} />
                {(!collapsed || mobileMenuOpen) && <span>Үй жұмыстары</span>}
              </button>
              <button
                className={studentTab === "curriculum" ? "active" : ""}
                onClick={() => {
                  setStudentTab("curriculum");
                  setMobileMenuOpen(false);
                }}
              >
                <IconBook size={18} />
                {(!collapsed || mobileMenuOpen) && <span>5–11 сынып тақырыптары</span>}
              </button>
              <button
                className={studentTab === "bio" ? "active" : ""}
                onClick={() => {
                  setStudentTab("bio");
                  setMobileMenuOpen(false);
                }}
              >
                <IconUser size={18} />
                {(!collapsed || mobileMenuOpen) && <span>Менің анкетам</span>}
              </button>
            </nav>

            {(!collapsed || mobileMenuOpen) && (
              <div className="sidebar-footer">
                <div className="grade-pill">
                  {student.school} · {student.gradeClass}
                </div>
              </div>
            )}
          </aside>

          <header className="topbar">
            <div className="topbar-left">
              <button
                className="mobile-menu-btn"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Мәзірді ашу"
              >
                <IconSidebar size={18} />
              </button>
              <span className="badge-grade desktop-only">
                Оқушы · {student.school} ({student.gradeClass})
              </span>
              <span className="mobile-brand-title">Zerek AI</span>
            </div>
            <div className="topbar-right">
              <button className="user-btn" onClick={() => setStudentTab("bio")}>
                <IconUser size={14} />
                <span className="user-name-trunc">{student.fullName}</span>
              </button>
              <button
                className="btn-ghost-sm"
                onClick={() => {
                  logoutStudent();
                  setStudent(null);
                }}
              >
                Шығу
              </button>
            </div>
          </header>

          <main className="workspace">
            {studentTab === "chat" && (
              <GeminiMathChat
                role="student"
                userId={student.id}
                displayName={student.fullName}
                threads={studentThreads}
                activeThreadId={activeStudentThreadId}
                onThreadsChange={(next, activeId) => {
                  setStudentThreads(next);
                  setActiveStudentThreadId(activeId);
                }}
                initialPrompt={chatSeedPrompt}
                onClearInitialPrompt={() => setChatSeedPrompt("")}
              />
            )}

            {studentTab === "homework" && (
              <div className="page-wrap">
                <div className="page-header">
                  <div>
                    <h1>Менің үй жұмыстарым · Classroom</h1>
                    <p>
                      Сыныбыңызға ({student.gradeClass}) жарияланған тапсырмалар немесе мұғалім
                      берген сынып кодымен қосылыңыз.
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <input
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value)}
                      placeholder="Сынып коды..."
                      style={{
                        padding: "8px 11px",
                        borderRadius: 9,
                        border: "1px solid var(--border-subtle)",
                        background: "var(--bg-surface-solid)",
                        color: "var(--ink-primary)",
                        width: 145,
                      }}
                    />
                    <button
                      className="btn-violet"
                      onClick={() => {
                        const res = joinClassByCode(student.id, joinCodeInput);
                        if (res.error) setJoinMsg(res.error);
                        else if (res.updated) {
                          setStudent(res.updated);
                          setJoinCodeInput("");
                          setJoinMsg("Сыныпқа сәтті қосылдыңыз ✓");
                        }
                      }}
                    >
                      Сыныпқа қосылу
                    </button>
                  </div>
                </div>

                {joinMsg && (
                  <div className="meta-callout" style={{ marginBottom: 14 }}>
                    {joinMsg}
                  </div>
                )}

                {studentHomeworks.length === 0 ? (
                  <div className="glass-card">
                    <h3>Әзірге үй жұмысы жарияланбаған</h3>
                    <p style={{ color: "var(--ink-muted)", fontSize: "0.9rem" }}>
                      Мұғалім өз порталында <strong>{student.gradeClass}</strong> сыныбын ашып
                      тапсырма жариялағанда немесе сізге сынып кодын бергенде осында шығады.
                    </p>
                  </div>
                ) : (
                  <div className="gc-homework-layout">
                    <div>
                      {studentHomeworks.map((hw) => {
                        const sub = hw.submissions.find((s) => s.studentId === student.id);
                        const st = sub
                          ? sub.grade !== undefined
                            ? `Бағаланды: ${sub.grade}/${hw.maxScore}`
                            : "Тапсырылды"
                          : "Тапсырылмаған";
                        return (
                          <article
                            key={hw.id}
                            className={`hw-stream-card ${activeHw?.id === hw.id ? "active" : ""}`}
                            onClick={() => selectHomeworkForStudent(hw)}
                          >
                            <div className="topic-top" style={{ marginBottom: 6 }}>
                              <span className="badge-grade">
                                {hw.className} · {hw.teacherName}
                              </span>
                              <span className={`badge-imp ${sub ? "medium" : "high"}`}>{st}</span>
                            </div>
                            <h4 style={{ margin: "0 0 6px" }}>{hw.title}</h4>
                            <p className="topic-mistake">{hw.description}</p>
                            <small style={{ color: "var(--ink-muted)", fontSize: "0.75rem" }}>
                              Мерзімі: {hw.dueDate} · Макс: {hw.maxScore} балл
                            </small>
                          </article>
                        );
                      })}
                    </div>

                    {activeHw && (
                      <section className="glass-card">
                        <div className="topic-top" style={{ marginBottom: 10 }}>
                          <h3 style={{ margin: 0 }}>Менің жұмысым</h3>
                          <span className="badge-grade">
                            {mySubmission
                              ? mySubmission.grade !== undefined
                                ? `${mySubmission.grade} / ${activeHw.maxScore} балл`
                                : "Мұғалім тексеруде"
                              : "Тағайындалды"}
                          </span>
                        </div>
                        <p style={{ fontSize: "0.84rem", color: "var(--ink-muted)", marginTop: 0 }}>
                          <strong>{activeHw.title}:</strong> {activeHw.description}
                        </p>

                        {mySubmission?.teacherFeedback && (
                          <div className="meta-callout" style={{ marginBottom: 12 }}>
                            <strong>Мұғалім пікірі:</strong> {mySubmission.teacherFeedback}
                          </div>
                        )}

                        <div className="form-field">
                          <label>Жазбаша шығару қадамдарың</label>
                          <textarea
                            rows={4}
                            value={hwSolutionText}
                            onChange={(e) => setHwSolutionText(e.target.value)}
                            placeholder="1-қадам: ...&#10;2-қадам: ..."
                          />
                        </div>

                        <div className="form-field">
                          <input
                            ref={hwFileRef}
                            type="file"
                            accept="image/*,.pdf,.docx,.txt"
                            className="sr-only"
                            onChange={handleHwAttachment}
                          />
                          <button
                            type="button"
                            className="btn-soft-violet"
                            onClick={() => hwFileRef.current?.click()}
                          >
                            <IconPaperclip size={16} />
                            <span>+ Файл немесе дәптер суретін тіркеу</span>
                          </button>
                          {hwFileName && (
                            <div style={{ marginTop: 8, fontSize: "0.8rem" }}>
                              Тіркелді: <strong>{hwFileName}</strong>
                              {hwFileData.startsWith("data:image/") && (
                                <img
                                  src={hwFileData}
                                  alt="Дәптер фотосы"
                                  style={{
                                    display: "block",
                                    maxWidth: 220,
                                    borderRadius: 8,
                                    marginTop: 6,
                                  }}
                                />
                              )}
                            </div>
                          )}
                        </div>

                        {hwSelfCheckNote && (
                          <div className="meta-callout" style={{ marginBottom: 12 }}>
                            {hwSelfCheckNote}
                          </div>
                        )}

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button className="btn-violet" onClick={turnInHomework}>
                            {mySubmission ? "Қайта тапсыру" : "Үй жұмысын тапсыру"}
                          </button>
                          <button
                            type="button"
                            className="btn-soft-violet"
                            onClick={() => {
                              const check = analyzeMathSubmission(hwSolutionText, "student");
                              setHwSelfCheckNote(check.summaryText);
                            }}
                          >
                            ЖИ-мен өзін-өзі тексеру
                          </button>
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </div>
            )}

            {studentTab === "curriculum" && (
              <div className="page-wrap">
                <div className="page-header">
                  <div>
                    <h1>5–11 сынып тақырыптары</h1>
                    <p>Барлық маңызды және орташа маңызды тақырыптар ретімен.</p>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {(
                      [
                        ["ALL", "Барлығы"],
                        ["high", "Маңызды"],
                        ["medium", "Орташа"],
                      ] as const
                    ).map(([v, l]) => (
                      <button
                        key={v}
                        className={`grade-tab ${importanceFilter === v ? "active" : ""}`}
                        onClick={() => setImportanceFilter(v)}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grade-tabs">
                  <button
                    className={`grade-tab ${selectedGrade === "ALL" ? "active" : ""}`}
                    onClick={() => setSelectedGrade("ALL")}
                  >
                    Барлығы ({CURRICULUM_5_11.length})
                  </button>
                  {[5, 6, 7, 8, 9, 10, 11].map((g) => (
                    <button
                      key={g}
                      className={`grade-tab ${selectedGrade === g ? "active" : ""}`}
                      onClick={() => setSelectedGrade(g)}
                    >
                      {g}-сынып
                    </button>
                  ))}
                </div>

                <div className="topics-grid">
                  {filteredTopics.map((t) => (
                    <article className="topic-card" key={t.id}>
                      <div className="topic-top">
                        <span className="badge-grade">
                          {t.grade}-сынып · {t.section}
                        </span>
                        <span className={`badge-imp ${t.importance}`}>
                          {t.importance === "high" ? "Маңызды" : "Орташа"}
                        </span>
                      </div>
                      <h4>{t.title}</h4>
                      <p className="topic-mistake">
                        <strong>Жиі қате:</strong> {t.commonMistake}
                      </p>
                      <div className="topic-sample">{t.sampleProblem}</div>
                      <div className="topic-actions">
                        <button className="btn-violet" onClick={() => setInspectedTopic(t)}>
                          Қатені талдау
                        </button>
                        <button
                          className="btn-soft-violet"
                          onClick={() => {
                            setChatSeedPrompt(
                              `${t.sampleProblem}\nШығару жолым:\n${t.sampleSteps.join("\n")}`
                            );
                            setStudentTab("chat");
                          }}
                        >
                          Чатта ашу
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {studentTab === "bio" && bio && (
              <div className="page-wrap">
                <div className="page-header">
                  <div>
                    <h1>Оқушы анкетасы және биографиясы</h1>
                    <p>Өзіңіз туралы мәліметтер мен оқу мақсаттарыңыз.</p>
                  </div>
                </div>

                <form
                  className="glass-card"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveStudentBio(student.id, bio);
                    setBioSavedToast(true);
                    setTimeout(() => setBioSavedToast(false), 2600);
                  }}
                >
                  <div className="bio-grid">
                    <div className="form-field">
                      <label>Аты-жөні</label>
                      <input
                        value={bio.fullName}
                        onChange={(e) => setBio({ ...bio, fullName: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label>Туған күні</label>
                      <input
                        type="date"
                        value={bio.birthDate}
                        onChange={(e) => setBio({ ...bio, birthDate: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label>Мектебі</label>
                      <input
                        value={bio.school}
                        onChange={(e) => setBio({ ...bio, school: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label>Сыныбы</label>
                      <input
                        value={bio.gradeClass}
                        onChange={(e) => setBio({ ...bio, gradeClass: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label>Математика пәні мұғалімі</label>
                      <input
                        value={bio.teacherName}
                        onChange={(e) => setBio({ ...bio, teacherName: e.target.value })}
                        placeholder="Пән мұғалімінің аты-жөні"
                      />
                    </div>
                    <div className="form-field">
                      <label>Хоббиі мен қызығушылығы</label>
                      <input
                        value={bio.hobby}
                        onChange={(e) => setBio({ ...bio, hobby: e.target.value })}
                        placeholder="Мысалы: шахмат, спорт"
                      />
                    </div>
                    <div className="form-field">
                      <label>Сүйікті тақырыбы</label>
                      <input
                        value={bio.favoriteTopic}
                        onChange={(e) => setBio({ ...bio, favoriteTopic: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label>Қиналатын тақырыптар</label>
                      <input
                        value={bio.weakTopics}
                        onChange={(e) => setBio({ ...bio, weakTopics: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="form-field">
                    <label>Оқу мақсатым</label>
                    <input
                      value={bio.goal}
                      onChange={(e) => setBio({ ...bio, goal: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label>Қысқаша биография</label>
                    <textarea
                      rows={3}
                      value={bio.bio}
                      onChange={(e) => setBio({ ...bio, bio: e.target.value })}
                    />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <button type="submit" className="btn-violet">
                      Анкетаны сақтау
                    </button>
                    {bioSavedToast && (
                      <span style={{ color: "#10b981", fontWeight: 700, fontSize: "0.85rem" }}>
                        ✓ Сақталды!
                      </span>
                    )}
                  </div>
                </form>
              </div>
            )}
          </main>
        </>
      )}

      {/* ==================== 3A. TEACHER AUTH GATE ==================== */}
      {route === "teacher" && !teacher && (
        <div className="gateway-wrap">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="topic-top" style={{ marginBottom: 10 }}>
              <span className="portal-url-tag">Мұғалім порталы · /teacher</span>
              <button className="btn-ghost-sm" onClick={() => navigateTo("gateway")}>
                ← Артқа
              </button>
            </div>
            <h3>
              {tchAuthMode === "register" ? "Мұғалім ретінде тіркелу" : "Мұғалім кабинетіне кіру"}
            </h3>

            <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
              <button
                type="button"
                className={`grade-tab ${tchAuthMode === "register" ? "active" : ""}`}
                onClick={() => {
                  setTchAuthMode("register");
                  setTchAuthErr("");
                }}
              >
                Тіркелу
              </button>
              <button
                type="button"
                className={`grade-tab ${tchAuthMode === "login" ? "active" : ""}`}
                onClick={() => {
                  setTchAuthMode("login");
                  setTchAuthErr("");
                }}
              >
                Кіру
              </button>
            </div>

            <form onSubmit={handleTeacherAuth}>
              {tchAuthMode === "register" && (
                <>
                  <div className="form-field">
                    <label>Аты-жөніңіз *</label>
                    <input
                      required
                      value={tchName}
                      onChange={(e) => setTchName(e.target.value)}
                      placeholder="Өз аты-жөніңізді жазыңыз"
                    />
                  </div>
                  <div className="form-field">
                    <label>Мектеп немесе Оқу орны *</label>
                    <input
                      required
                      value={tchSchool}
                      onChange={(e) => setTchSchool(e.target.value)}
                      placeholder="Мысалы: №159 мектеп-гимназия"
                    />
                  </div>
                  <div className="form-field">
                    <label>Пәніңіз</label>
                    <input
                      value={tchSubject}
                      onChange={(e) => setTchSubject(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="form-field">
                <label>Логин немесе Email *</label>
                <input
                  required
                  value={tchEmail}
                  onChange={(e) => setTchEmail(e.target.value)}
                  placeholder="teacher@school.kz немесе логин"
                />
              </div>
              <div className="form-field">
                <label>Құпиясөз *</label>
                <input
                  type="password"
                  required
                  value={tchPass}
                  onChange={(e) => setTchPass(e.target.value)}
                  placeholder="Кемінде 4 таңба"
                />
              </div>

              {tchAuthErr && <p className="modal-warn">{tchAuthErr}</p>}

              <button
                type="submit"
                className="btn-violet"
                style={{ width: "100%", justifyContent: "center" }}
              >
                {tchAuthMode === "register" ? "Тіркеліп кіру" : "Кабинетке кіру"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 3B. AUTHENTICATED TEACHER WEBSITE (/teacher) ==================== */}
      {route === "teacher" && teacher && (
        <>
          <aside
            className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}
            aria-label="Мұғалім мәзірі"
          >
            <div className="brand-bar">
              {(!collapsed || mobileMenuOpen) && (
                <div className="brand-id">
                  <div className="brand-mark brand-mark-owl">
                    <img src="/zerek-owl.png" alt="Zerek" />
                  </div>
                  <div className="brand-text">
                    <strong>Zerek AI</strong>
                    <small>Мұғалім сайты</small>
                  </div>
                </div>
              )}
              <button
                className="collapse-btn"
                onClick={() => {
                  if (window.innerWidth <= 768) setMobileMenuOpen(false);
                  else setCollapsed((v) => !v);
                }}
                aria-label="Мәзірді жинау немесе ашу"
              >
                <IconSidebar size={17} />
              </button>
            </div>

            <nav className="side-nav">
              <button
                className={teacherTab === "classes" ? "active" : ""}
                onClick={() => {
                  setTeacherTab("classes");
                  setSelectedClassId(null);
                  setMobileMenuOpen(false);
                }}
              >
                <IconUsers size={18} />
                {(!collapsed || mobileMenuOpen) && <span>Менің сыныптарым</span>}
              </button>
              <button
                className={teacherTab === "chat" ? "active" : ""}
                onClick={() => {
                  setTeacherTab("chat");
                  setMobileMenuOpen(false);
                }}
              >
                <IconSpark size={18} />
                {(!collapsed || mobileMenuOpen) && <span>ЖИ Чат · Фото тексеру</span>}
              </button>

              {/* Compact Chat History subsection right underneath ЖИ Чат · Фото тексеру */}
              {(!collapsed || mobileMenuOpen) && (
                <SidebarChatSublist
                  threads={teacherThreads}
                  activeThreadId={activeTeacherThreadId}
                  onNewChat={() => {
                    setTeacherTab("chat");
                    setActiveTeacherThreadId("");
                    setMobileMenuOpen(false);
                  }}
                  onSelectThread={(id) => {
                    setTeacherTab("chat");
                    setActiveTeacherThreadId(id);
                    setMobileMenuOpen(false);
                  }}
                  onDeleteThread={(id) => {
                    const updated = teacherThreads.filter((t) => t.id !== id);
                    setTeacherThreads(updated);
                    saveChatThreads(teacher.id, updated);
                    if (activeTeacherThreadId === id) {
                      setActiveTeacherThreadId(updated[0]?.id || "");
                    }
                  }}
                />
              )}
            </nav>

            {(!collapsed || mobileMenuOpen) && (
              <div className="sidebar-footer">
                <div className="grade-pill">{teacher.school}</div>
              </div>
            )}
          </aside>

          <header className="topbar">
            <div className="topbar-left">
              <button
                className="mobile-menu-btn"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Мәзірді ашу"
              >
                <IconSidebar size={18} />
              </button>
              <span className="badge-grade desktop-only">
                Мұғалім · {teacher.school} ({teacher.subject})
              </span>
              <span className="mobile-brand-title">Zerek AI</span>
            </div>
            <div className="topbar-right">
              <span className="user-btn">
                <IconUser size={14} />
                <span className="user-name-trunc">{teacher.fullName}</span>
              </span>
              <button
                className="btn-ghost-sm"
                onClick={() => {
                  logoutTeacher();
                  setTeacher(null);
                }}
              >
                Шығу
              </button>
            </div>
          </header>

          <main className="workspace">
            {teacherTab === "chat" && (
              <GeminiMathChat
                role="teacher"
                userId={teacher.id}
                displayName={teacher.fullName}
                threads={teacherThreads}
                activeThreadId={activeTeacherThreadId}
                onThreadsChange={(next, activeId) => {
                  setTeacherThreads(next);
                  setActiveTeacherThreadId(activeId);
                }}
              />
            )}

            {teacherTab === "classes" && !selectedClass && (
              <div className="page-wrap">
                <div className="page-header">
                  <div>
                    <h1>Мен сабақ беретін сыныптар</h1>
                    <p>
                      Сыныптарыңызды қосып, үй жұмысын жариялаңыз және оқушылардың шешімдерін
                      ЖИ-мен тексеріңіз.
                    </p>
                  </div>
                  <button className="btn-violet" onClick={() => setNewClassModal(true)}>
                    <IconPlus size={16} />
                    <span>Жаңа сынып қосу</span>
                  </button>
                </div>

                {teacherClasses.length === 0 ? (
                  <div className="glass-card">
                    <h3>Әзірге сынып қосылмаған</h3>
                    <p style={{ color: "var(--ink-muted)", fontSize: "0.9rem" }}>
                      Өзіңіз сабақ беретін алғашқы сыныпты (мысалы: <strong>8А</strong>, Алгебра)
                      ашыңыз.
                    </p>
                    <button className="btn-violet" onClick={() => setNewClassModal(true)}>
                      <IconPlus size={16} />
                      <span>Алғашқы сыныпты ашу</span>
                    </button>
                  </div>
                ) : (
                  <div className="classroom-cards-grid">
                    {teacherClasses.map((cls) => {
                      const clsHomeworks = allHomeworks.filter((h) => h.classId === cls.id);
                      const totalSubs = clsHomeworks.reduce(
                        (sum, h) => sum + h.submissions.length,
                        0
                      );
                      const enrolled = getStudentsInClass(cls);
                      return (
                        <article
                          className="gc-class-card"
                          key={cls.id}
                          onClick={() => setSelectedClassId(cls.id)}
                        >
                          <div className="gc-banner" style={{ background: cls.accentGradient }}>
                            <span className="gc-code-pill">Код: {cls.code}</span>
                            <h3>{cls.name}</h3>
                            <p>{cls.subject}</p>
                          </div>
                          <div className="gc-body">
                            <div>
                              <strong>Кабинет / Кесте:</strong> {cls.room} · {cls.schedule}
                            </div>
                            <div>
                              <strong>Тіркелген оқушылар:</strong> {enrolled.length}
                            </div>
                            <div
                              style={{
                                marginTop: 6,
                                color: "var(--violet-600)",
                                fontWeight: 600,
                              }}
                            >
                              Үй жұмыстары: {clsHomeworks.length} · Тапсырылғаны: {totalSubs} →
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {teacherTab === "classes" && selectedClass && (
              <div className="page-wrap">
                <div className="page-header">
                  <div>
                    <button
                      className="btn-ghost-sm"
                      style={{ marginBottom: 8 }}
                      onClick={() => setSelectedClassId(null)}
                    >
                      ← Сыныптар тізіміне қайту
                    </button>
                    <h1>
                      {selectedClass.name} · {selectedClass.subject}
                    </h1>
                    <p>
                      {selectedClass.room} · {selectedClass.schedule} · Сынып коды:{" "}
                      <strong>{selectedClass.code}</strong>
                    </p>
                  </div>
                </div>

                <div className="gc-homework-layout">
                  <div>
                    <section className="glass-card" style={{ marginBottom: 16 }}>
                      <h3>Осы сыныпқа үй жұмысын жариялау</h3>
                      <div className="form-field">
                        <label>Тапсырма атауы</label>
                        <input
                          value={newHwTitle}
                          onChange={(e) => setNewHwTitle(e.target.value)}
                          placeholder="Мысалы: Үй жұмысы №1 — Квадрат теңдеулер"
                        />
                      </div>
                      <div className="form-field">
                        <label>Есептің шарты</label>
                        <textarea
                          rows={2}
                          value={newHwDesc}
                          onChange={(e) => setNewHwDesc(e.target.value)}
                          placeholder="Шығарылатын есепті жазыңыз..."
                        />
                      </div>
                      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                        <input
                          value={newHwDue}
                          onChange={(e) => setNewHwDue(e.target.value)}
                          style={{
                            padding: "8px 10px",
                            borderRadius: 8,
                            border: "1px solid var(--border-subtle)",
                            background: "var(--bg-subtle)",
                            color: "var(--ink-primary)",
                          }}
                        />
                        <button
                          className="btn-violet"
                          onClick={() => publishHomework(selectedClass)}
                        >
                          Жариялау
                        </button>
                      </div>
                    </section>

                    {allHomeworks
                      .filter((h) => h.classId === selectedClass.id)
                      .map((hw) => (
                        <article className="glass-card" key={hw.id} style={{ marginBottom: 12 }}>
                          <div className="topic-top">
                            <h4 style={{ margin: 0 }}>{hw.title}</h4>
                            <span className="badge-grade">{hw.dueDate}</span>
                          </div>
                          <p className="topic-mistake" style={{ margin: "6px 0 10px" }}>
                            {hw.description}
                          </p>

                          {hw.submissions.length === 0 ? (
                            <span className="badge-imp medium">Әзірге ешкім тапсырмаған</span>
                          ) : (
                            hw.submissions.map((sub) => {
                              const key = `${hw.id}_${sub.studentId}`;
                              return (
                                <div
                                  key={key}
                                  style={{
                                    padding: 12,
                                    borderRadius: 10,
                                    background: "var(--bg-subtle)",
                                    marginBottom: 8,
                                  }}
                                >
                                  <div className="topic-top" style={{ marginBottom: 6 }}>
                                    <strong>Оқушы: {sub.studentName}</strong>
                                    <small>{sub.submittedAt}</small>
                                  </div>
                                  <pre
                                    style={{
                                      margin: "0 0 8px",
                                      fontFamily: "var(--font-mono)",
                                      fontSize: "0.8rem",
                                      whiteSpace: "pre-wrap",
                                    }}
                                  >
                                    {sub.solutionText}
                                  </pre>
                                  {sub.attachmentDataUrl?.startsWith("data:image/") && (
                                    <img
                                      src={sub.attachmentDataUrl}
                                      alt="Оқушы дәптері"
                                      style={{ maxWidth: 220, borderRadius: 8, marginBottom: 8 }}
                                    />
                                  )}

                                  <div
                                    style={{
                                      display: "flex",
                                      gap: 8,
                                      flexWrap: "wrap",
                                      marginTop: 8,
                                    }}
                                  >
                                    <input
                                      type="number"
                                      min={0}
                                      max={10}
                                      placeholder="Балл"
                                      value={
                                        gradeInputs[key]?.score ??
                                        (sub.grade !== undefined ? String(sub.grade) : "")
                                      }
                                      onChange={(e) =>
                                        setGradeInputs((p) => ({
                                          ...p,
                                          [key]: {
                                            score: e.target.value,
                                            comment: p[key]?.comment || sub.teacherFeedback || "",
                                          },
                                        }))
                                      }
                                      style={{
                                        width: 78,
                                        padding: "6px 9px",
                                        borderRadius: 8,
                                        border: "1px solid var(--border-subtle)",
                                      }}
                                    />
                                    <input
                                      placeholder="Мұғалім пікірі..."
                                      value={
                                        gradeInputs[key]?.comment ?? (sub.teacherFeedback || "")
                                      }
                                      onChange={(e) =>
                                        setGradeInputs((p) => ({
                                          ...p,
                                          [key]: {
                                            score: p[key]?.score || String(sub.grade ?? 9),
                                            comment: e.target.value,
                                          },
                                        }))
                                      }
                                      style={{
                                        flex: 1,
                                        minWidth: 140,
                                        padding: "6px 9px",
                                        borderRadius: 8,
                                        border: "1px solid var(--border-subtle)",
                                      }}
                                    />
                                    <button
                                      className="btn-soft-violet"
                                      disabled={gradingBusyKey === key}
                                      onClick={() => gradeSubmission(hw, sub, true)}
                                    >
                                      {gradingBusyKey === key ? "ЖИ..." : "ЖИ-мен тексеру"}
                                    </button>
                                    <button
                                      className="btn-violet"
                                      onClick={() => gradeSubmission(hw, sub, false)}
                                    >
                                      Сақтау
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </article>
                      ))}
                  </div>

                  <section className="glass-card">
                    <h3>Тіркелген оқушылар ({selectedClass.name})</h3>
                    {getStudentsInClass(selectedClass).length === 0 ? (
                      <p style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                        Оқушылар <strong>{selectedClass.name}</strong> сыныбын немесе{" "}
                        <strong>{selectedClass.code}</strong> кодын жазып тіркелгенде тізім осында
                        шығады.
                      </p>
                    ) : (
                      <table className="clean-table">
                        <thead>
                          <tr>
                            <th>№</th>
                            <th>Аты-жөні</th>
                            <th>Мектебі</th>
                          </tr>
                        </thead>
                        <tbody>
                          {getStudentsInClass(selectedClass).map((st, idx) => (
                            <tr key={st.id}>
                              <td>{idx + 1}</td>
                              <td>
                                <strong>{st.fullName}</strong>
                              </td>
                              <td>{st.school}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </section>
                </div>
              </div>
            )}
          </main>
        </>
      )}

      {/* ADD CLASS MODAL */}
      {newClassModal && (
        <div className="modal-backdrop" onClick={() => setNewClassModal(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Жаңа сынып қосу</h3>
            <form onSubmit={handleCreateClass}>
              <div className="form-field">
                <label>Сынып (мысалы: 8А) *</label>
                <input
                  required
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="8А"
                />
              </div>
              <div className="form-field">
                <label>Пән</label>
                <input
                  value={newClassSubj}
                  onChange={(e) => setNewClassSubj(e.target.value)}
                  placeholder="Алгебра"
                />
              </div>
              <div className="bio-grid">
                <div className="form-field">
                  <label>Кабинет</label>
                  <input
                    value={newClassRoom}
                    onChange={(e) => setNewClassRoom(e.target.value)}
                    placeholder="308-кабинет"
                  />
                </div>
                <div className="form-field">
                  <label>Кесте</label>
                  <input
                    value={newClassSched}
                    onChange={(e) => setNewClassSched(e.target.value)}
                    placeholder="Дс, Ср, Жм"
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button type="submit" className="btn-violet">
                  Сыныпты ашу
                </button>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => setNewClassModal(false)}
                >
                  Жабу
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TOPIC MODAL */}
      {inspectedTopic && (
        <div className="modal-backdrop" onClick={() => setInspectedTopic(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: 560 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>
              {inspectedTopic.grade}-сынып · {inspectedTopic.title}
            </h3>
            <div className="topic-sample" style={{ marginBottom: 10 }}>
              {inspectedTopic.sampleProblem}
            </div>
            {inspectedTopic.sampleSteps.map((st, i) => (
              <div
                key={i}
                className={`step-row-card ${
                  i === inspectedTopic.errorStep
                    ? "error"
                    : i > inspectedTopic.errorStep
                    ? "cascade"
                    : "ok"
                }`}
                style={{ marginBottom: 6 }}
              >
                <div className="step-formula">
                  {i + 1}) {st}
                </div>
              </div>
            ))}
            <div className="meta-callout" style={{ marginTop: 8 }}>
              <strong>Түсіндірме:</strong> {inspectedTopic.diagnosis}
            </div>
            <div className="meta-callout" style={{ marginTop: 8 }}>
              <strong>Дұрыс шешімі:</strong> {inspectedTopic.correctSolution}
            </div>
            <div className="modal-actions">
              <button className="btn-ghost-sm" onClick={() => setInspectedTopic(null)}>
                Жабу
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
