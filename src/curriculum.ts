export type Importance = "high" | "medium";
export type ErrorCategoryKey =
  | "conceptual"
  | "procedural"
  | "computational"
  | "transformation"
  | "domain";

export interface CurriculumTopic {
  id: string;
  grade: number;
  title: string;
  section: string;
  importance: Importance;
  commonMistake: string;
  sampleProblem: string;
  sampleSteps: string[];
  errorStep: number;
  radatz: string;
  newman: string;
  categoryKey: ErrorCategoryKey;
  diagnosis: string;
  socraticHint: string;
  correctSolution: string;
  remedialPrompt: string;
  remedialAnswer: string;
}

export const CURRICULUM_5_11: CurriculumTopic[] = [
  // ==================== 5-СЫНЫП ====================
  {
    id: "g5-frac-add",
    grade: 5,
    title: "Бөлімдері әртүрлі жай бөлшектерді қосу және азайту",
    section: "Жай бөлшектер",
    importance: "high",
    commonMistake: "Ортақ бөлімге келтірмей, алымын алымына, бөлімін бөліміне тікелей қосу",
    sampleProblem: "2/3 + 1/4 өрнегінің мәнін табыңыз",
    sampleSteps: ["2/3 + 1/4", "= (2 + 1) / (3 + 4)", "= 3/7"],
    errorStep: 1,
    radatz: "Тұжырымдамалық қате (Көбейту ережесін қосуға тасымалдау)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "conceptual",
    diagnosis:
      "Оқушы бөлшектерді қосу кезінде ең кіші ортақ бөлімді (ЕКОЕ(3,4) = 12) табудың орнына алымдары мен бөлімдерін тікелей қосқан. Шыққан 3/7 саны бастапқы 2/3 қосылғышынан кіші болып кеткен.",
    socraticHint:
      "2/3 дегеніміз жартыдан көп (шамамен 0,67), ал сіздің жауабыңыз 3/7 жартыдан аз (0,43). Оң сан қосқанда қосынды кішіреюі мүмкін бе? 3 пен 4-тің ортақ бөлімі қандай сан?",
    correctSolution: "2/3 + 1/4\nОртақ бөлім = 12:\n= 8/12 + 3/12\n= 11/12",
    remedialPrompt: "Бекіту: 1/2 + 1/6 қосындысын қысқартылған бөлшек түрінде жазыңыз (мыс: 2/3):",
    remedialAnswer: "2/3",
  },
  {
    id: "g5-dec-mult",
    grade: 5,
    title: "Ондық бөлшектерді көбейту және үтір қою",
    section: "Ондық бөлшектер",
    importance: "high",
    commonMistake: "Көбейтіндіде үтірден кейінгі цифрлар санын дұрыс санамау",
    sampleProblem: "0,25 · 0,4 көбейтіндісін есептеңіз",
    sampleSteps: ["25 · 4 = 100", "Үтірден кейін екі цифр қалдырамыз", "0,25 · 0,4 = 1,00 = 1"],
    errorStep: 1,
    radatz: "Процедуралық қате (Үтір разрядын анықтау)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis:
      "Оқушы тек бірінші көбейткіштегі (0,25) екі цифрды ескеріп, екінші көбейткіштегі (0,4) бір цифрды қоспаған. Барлығы оң жақтан 2 + 1 = 3 цифр бөлу керек еді.",
    socraticHint:
      "0,25 санын тағы 1-ден кіші 0,4 санына көбейткенде нәтиже 1-ге тең болып үлкеюі мүмкін бе? Екі көбейткіште үтірден кейін барлығы неше цифр тұр?",
    correctSolution: "25 · 4 = 100\nҮтірден кейін 2 + 1 = 3 цифр:\n0,25 · 0,4 = 0,100 = 0,1",
    remedialPrompt: "Бекіту: 0,5 · 0,06 мәні нешеге тең? (нүкте не үтірмен, мыс: 0.03):",
    remedialAnswer: "0.03",
  },
  {
    id: "g5-percent",
    grade: 5,
    title: "Санның пайызын және пайызы бойынша санды табу",
    section: "Пайыздар",
    importance: "medium",
    commonMistake: "Пайызды ондық бөлшекке айналдырғанда 100-ге бөлуді ұмыту",
    sampleProblem: "240 санының 15%-ын табыңыз",
    sampleSteps: ["15% = 1,5", "240 · 1,5 = 360"],
    errorStep: 0,
    radatz: "Тұжырымдамалық қате (Пайыз ұғымы)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "conceptual",
    diagnosis: "15%-ды 100-ге бөлгенде 0,15 шығуы тиіс, ал оқушы 10-ға бөліп 1,5 деп алған.",
    socraticHint: "1% дегеніміз жүзден бір бөлік (0,01). Сонда 15% ондық бөлшекпен қалай жазылады?",
    correctSolution: "15% = 15 / 100 = 0,15\n240 · 0,15 = 36",
    remedialPrompt: "Бекіту: 200 санының 25%-ы нешеге тең?",
    remedialAnswer: "50",
  },

  // ==================== 6-СЫНЫП ====================
  {
    id: "g6-neg-ops",
    grade: 6,
    title: "Таңбалары әртүрлі рационал сандарды қосу және азайту",
    section: "Рационал сандар",
    importance: "high",
    commonMistake: "Екі теріс санды қосқанда «минус пен минус плюс береді» ережесін шатастыру",
    sampleProblem: "-8 + (-5) өрнегінің мәнін табыңыз",
    sampleSteps: ["-8 + (-5)", "Екі минус оң сан береді", "= +13"],
    errorStep: 1,
    radatz: "Тұжырымдамалық қате (Көбейту таңба ережесін қосуға қолдану)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "conceptual",
    diagnosis:
      "Оқушы теріс сандарды көбейту ережесін (-a · (-b) = +ab) теріс сандарды қосу амалымен шатастырған.",
    socraticHint:
      "Ауа температурасы -8°C болды да, тағы 5 градусқа суытты (-5°C). Сонда күн +13°C жылы болып кете ме, әлде одан сайын суи ма?",
    correctSolution: "-8 + (-5) = -(8 + 5) = -13",
    remedialPrompt: "Бекіту: -6 + (-9) мәні нешеге тең?",
    remedialAnswer: "-15",
  },
  {
    id: "g6-linear-eq",
    grade: 6,
    title: "Жақша ашу және бір айнымалысы бар сызықтық теңдеулер",
    section: "Алгебралық өрнектер",
    importance: "high",
    commonMistake: "Жақша алдындағы көбейткішті екінші қосылғышқа көбейтпеу",
    sampleProblem: "2(x - 3) + 4 = 10 теңдеуін шешіңіз",
    sampleSteps: ["2(x - 3) + 4 = 10", "2x - 3 + 4 = 10", "2x + 1 = 10", "2x = 9", "x = 4,5"],
    errorStep: 1,
    radatz: "Процедуралық қате (Үлестірімділік заңы)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis: "2 саны x-ке көбейтіліп, -3 мүшесіне көбейтілмей қалған.",
    socraticHint: "2(x - 3) өрнегінде 2 саны жақша ішіндегі екі мүшеге де ортақ көбейткіш пе?",
    correctSolution: "2(x - 3) + 4 = 10\n2x - 6 + 4 = 10\n2x = 12\nx = 6",
    remedialPrompt: "Бекіту: 3(x - 4) = 15 теңдеуінен x-ті табыңыз:",
    remedialAnswer: "9",
  },
  {
    id: "g6-proportion",
    grade: 6,
    title: "Пропорцияның негізгі қасиеті және масштаб",
    section: "Қатынас және пропорция",
    importance: "medium",
    commonMistake: "Пропорцияның шеткі және ортаңғы мүшелерінің орнын ауыстырып көбейту",
    sampleProblem: "x / 6 = 10 / 15 пропорциясынан x-ті табыңыз",
    sampleSteps: ["x / 6 = 10 / 15", "10 · x = 6 · 15", "10x = 90", "x = 9"],
    errorStep: 1,
    radatz: "Процедуралық қате (Айқас көбейту реті)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis: "Шеткі мүшелер (x және 15) мен ортаңғы мүшелерді (6 және 10) көбейтудің орнына алымдарды көбейткен.",
    socraticHint: "x = 9 қойсақ, 9/6 = 1,5 болады, ал оң жағы 10/15 ≈ 0,67. Пропорцияда қай мүшелер өзара айқас көбейтіледі?",
    correctSolution: "15 · x = 6 · 10\n15x = 60\nx = 4",
    remedialPrompt: "Бекіту: x / 4 = 9 / 12 пропорциясынан x-ті табыңыз:",
    remedialAnswer: "3",
  },

  // ==================== 7-СЫНЫП ====================
  {
    id: "g7-binom",
    grade: 7,
    title: "Қысқаша көбейту формулалары: (a ± b)² және a² - b²",
    section: "Көпмүшелер",
    importance: "high",
    commonMistake: "Екі еселенген көбейтіндіні (2ab) түсіріп қалдыру: (a+b)² = a² + b²",
    sampleProblem: "(x + 3)² = 25 теңдеуінің оң түбірін табыңыз",
    sampleSteps: ["(x + 3)² = 25", "x² + 9 = 25", "x² = 16", "x = 4"],
    errorStep: 1,
    radatz: "Тұжырымдамалық қате (Сызықтық жалпылау)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "conceptual",
    diagnosis: "(x + 3)² ашқанда ортаңғы 6x қосылғышы түсіп қалған.",
    socraticHint: "x = 4 мәнін бастапқы (x + 3)² = 25 теңдеуіне қойсақ, (4+3)² нешеге тең болады?",
    correctSolution: "x² + 6x + 9 = 25\nx² + 6x - 16 = 0\n(x + 8)(x - 2) = 0 ⇒ оң түбірі x = 2",
    remedialPrompt: "Бекіту: (x + 5)² өрнегіндегі x-тің коэффициенті неше?",
    remedialAnswer: "10",
  },
  {
    id: "g7-powers",
    grade: 7,
    title: "Бүтін көрсеткішті дәреже және оның қасиеттері",
    section: "Дәреже",
    importance: "medium",
    commonMistake: "Негіздері бірдей дәрежелерді көбейткенде көрсеткіштерін қосудың орнына көбейту",
    sampleProblem: "a³ · a⁴ өрнегін ықшамдаңыз",
    sampleSteps: ["a³ · a⁴", "= a^(3 · 4)", "= a¹²"],
    errorStep: 1,
    radatz: "Процедуралық қате (Дәрежені дәрежеге шығарумен шатастыру)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis: "a^m · a^n = a^(m+n) формуласы мен (a^m)^n = a^(m·n) формуласы шатастырылған.",
    socraticHint: "a³ дегеніміз a·a·a (3 рет), ал a⁴ — a·a·a·a (4 рет). Барлығы неше a көбейтіліп тұр?",
    correctSolution: "a³ · a⁴ = a^(3 + 4) = a⁷",
    remedialPrompt: "Бекіту: 2² · 2³ мәні нешеге тең?",
    remedialAnswer: "32",
  },

  // ==================== 8-СЫНЫП ====================
  {
    id: "g8-quad",
    grade: 8,
    title: "Квадрат теңдеулер: Дискриминант және Виет теоремасы",
    section: "Квадрат теңдеулер",
    importance: "high",
    commonMistake: "Бос мүше c теріс болғанда D = b² - 4ac формуласында таңба жоғалту",
    sampleProblem: "x² - 5x - 6 = 0 теңдеуін шешіңіз",
    sampleSteps: ["a = 1, b = -5, c = -6", "D = (-5)² - 4·1·6 = 25 - 24 = 1", "x₁ = 3, x₂ = 2"],
    errorStep: 1,
    radatz: "Есептеу / таңбалық қате (Sign Error)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "computational",
    diagnosis: "c = -6 теріс таңбасы дискриминантты есептегенде ескерілмеген.",
    socraticHint: "-4 · 1 · (-6) көбейтіндісінің таңбасы қандай болады?",
    correctSolution: "D = 25 - 4·1·(-6) = 49\nx₁ = (5 + 7)/2 = 6, x₂ = (5 - 7)/2 = -1",
    remedialPrompt: "Бекіту: x² - 3x - 4 = 0 теңдеуінің дискриминанты D нешеге тең?",
    remedialAnswer: "25",
  },
  {
    id: "g8-ineq",
    grade: 8,
    title: "Теңсіздіктер және интервалдар әдісі",
    section: "Теңсіздіктер",
    importance: "high",
    commonMistake: "Теріс санға бөлгенде теңсіздік таңбасын қарама-қарсы ауыстырмау",
    sampleProblem: "-3x + 6 > 15 теңсіздігін шешіңіз",
    sampleSteps: ["-3x + 6 > 15", "-3x > 9", "x > -3"],
    errorStep: 2,
    radatz: "Процедуралық қате (Теңсіздік қасиеті)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis: "Теріс коэффициентке (-3) бөлгенде «>» белгісі «<» белгісіне ауыстырылмаған.",
    socraticHint: "x = 0 саны сіздің x > -3 жауабыңызға кіреді. Оны бастапқы теңсіздікке қойсақ, 6 > 15 дұрыс па?",
    correctSolution: "-3x > 9  | :(-3)\nx < -3",
    remedialPrompt: "Бекіту: -2x < 8 теңсіздігінің ең кіші бүтін шешімі неше?",
    remedialAnswer: "-3",
  },
  {
    id: "g8-pythagoras",
    grade: 8,
    title: "Пифагор теоремасы және тікбұрышты үшбұрыш",
    section: "Геометрия",
    importance: "medium",
    commonMistake: "Катетті тапқанда гипотенуза квадратынан азайтудың орнына қосып жіберу",
    sampleProblem: "Гипотенузасы 13 см, бір катеті 5 см тікбұрышты үшбұрыштың екінші катетін табыңыз",
    sampleSteps: ["b² = 13² + 5²", "b² = 169 + 25 = 194", "b = √194"],
    errorStep: 0,
    radatz: "Түрлендіру қатесі (Гипотенуза мен катет рөлін шатастыру)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "transformation",
    diagnosis: "Катет гипотенузадан үлкен болып шыққан (√194 > 13), себебі c² = a² + b² орнына b² = c² + a² жазылған.",
    socraticHint: "Тікбұрышты үшбұрышта ең ұзын қабырға қайсысы? Екінші катет 13 см-ден ұзын бола ала ма?",
    correctSolution: "b² = c² - a² = 13² - 5² = 169 - 25 = 144\nb = 12 см",
    remedialPrompt: "Бекіту: Гипотенузасы 10, катеті 6 болса, екінші катет нешеге тең?",
    remedialAnswer: "8",
  },

  // ==================== 9-СЫНЫП ====================
  {
    id: "g9-prog",
    grade: 9,
    title: "Арифметикалық және геометриялық прогрессиялар",
    section: "Тізбектер",
    importance: "high",
    commonMistake: "n-ші мүше формуласында (n - 1) орнына n көбейткішін қолдану",
    sampleProblem: "a₁ = 4, d = 3 арифметикалық прогрессиясының 10-мүшесін табыңыз",
    sampleSteps: ["aₙ = a₁ + n·d", "a₁₀ = 4 + 10 · 3", "a₁₀ = 34"],
    errorStep: 0,
    radatz: "Процедуралық қате (Формула құрылымы)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "procedural",
    diagnosis: "Бірінші мүшеден 10-мүшеге дейін 10 емес, 9 қадам (n - 1 = 9) жасалатыны ескерілмеген.",
    socraticHint: "Егер n = 1 десек, сіздің a₁ + n·d формулаңыз 4 + 3 = 7 береді, ал a₁ = 4 еді ғой. Формулада n бе, әлде (n - 1) ме?",
    correctSolution: "a₁₀ = a₁ + (10 - 1)·d = 4 + 9·3 = 31",
    remedialPrompt: "Бекіту: a₁ = 2, d = 5 болса, a₆ нешеге тең?",
    remedialAnswer: "27",
  },
  {
    id: "g9-trig-red",
    grade: 9,
    title: "Тригонометриялық тепе-теңдіктер және келтіру формулалары",
    section: "Тригонометрия",
    importance: "medium",
    commonMistake: "Ширектегі тригонометриялық функция таңбасын ескермеу",
    sampleProblem: "cos(150°) мәнін есептеңіз",
    sampleSteps: ["cos(150°) = cos(180° - 30°)", "= cos(30°)", "= √3 / 2"],
    errorStep: 1,
    radatz: "Тұжырымдамалық қате (Ширек таңбасы)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "conceptual",
    diagnosis: "150° бұрышы II ширекте орналасқан, ал II ширекте косинус теріс таңбалы болады.",
    socraticHint: "Бірлік шеңберде 150° қай ширекке түседі және ол жерде Ox осінің (косинустың) мәні оң ба, теріс пе?",
    correctSolution: "cos(150°) = cos(180° - 30°) = -cos(30°) = -√3 / 2",
    remedialPrompt: "Бекіту: cos(120°) мәні ондық бөлшекпен нешеге тең? (мыс: -0.5):",
    remedialAnswer: "-0.5",
  },

  // ==================== 10-СЫНЫП ====================
  {
    id: "g10-deriv",
    grade: 10,
    title: "Туынды ережелері және функцияның экстремум нүктелері",
    section: "Математикалық талдау",
    importance: "high",
    commonMistake: "Көбейтіндінің туындысын жеке туындылардың көбейтіндісі (u·v)' = u'·v' деп алу",
    sampleProblem: "f(x) = x² · sin(x) функциясының туындысын табыңыз",
    sampleSteps: ["f'(x) = (x²)' · (sin x)'", "f'(x) = 2x · cos(x)"],
    errorStep: 0,
    radatz: "Тұжырымдамалық қате (Лейбниц ережесін бұзу)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "conceptual",
    diagnosis: "Көбейтіндінің туындысы (u·v)' = u'v + uv' ережесінің орнына тікелей u'·v' қолданылған.",
    socraticHint: "Егер u = x, v = x болса, (x·x)' = (x²)' = 2x шығуы керек. Ал сіздің ережеңізбен 1 · 1 = 1 шығып қалады. Көбейтінді туындысының толық формуласы қандай?",
    correctSolution: "f'(x) = (x²)'·sin(x) + x²·(sin x)' = 2x·sin(x) + x²·cos(x)",
    remedialPrompt: "Бекіту: f(x) = x³ - 6x² + 5 болса, f'(2) мәні нешеге тең?",
    remedialAnswer: "-12",
  },
  {
    id: "g10-chain",
    grade: 10,
    title: "Күрделі функция туындысы",
    section: "Туынды",
    importance: "medium",
    commonMistake: "Ішкі функцияның туындысына көбейтуді ұмыту",
    sampleProblem: "y = (3x - 1)⁴ функциясының туындысын табыңыз",
    sampleSteps: ["y' = 4(3x - 1)³"],
    errorStep: 0,
    radatz: "Процедуралық қате (Ішкі аргумент туындысы)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis: "Сыртқы дәреже туындысы алынғанымен, ішкі (3x - 1)' = 3 туындысына көбейтілмеген.",
    socraticHint: "Аргумент жай x емес, (3x - 1) күрделі өрнегі. Күрделі функция ережесі бойынша тағы неге көбейту керек?",
    correctSolution: "y' = 4(3x - 1)³ · (3x - 1)' = 12(3x - 1)³",
    remedialPrompt: "Бекіту: y = (2x + 5)³ функциясының x = 0 нүктесіндегі туындысы y'(0) нешеге тең?",
    remedialAnswer: "150",
  },

  // ==================== 11-СЫНЫП ====================
  {
    id: "g11-log",
    grade: 11,
    title: "Логарифмдік және көрсеткіштік теңдеулер (ММЖ тексеру)",
    section: "Көрсеткіштік және логарифмдік функция",
    importance: "high",
    commonMistake: "Логарифмнің анықталу облысын (ММЖ / ОДЗ) тексермей бөгде түбірді қалдыру",
    sampleProblem: "log₂(x - 1) + log₂(x - 3) = 3 теңдеуін шешіңіз",
    sampleSteps: [
      "log₂((x - 1)(x - 3)) = 3",
      "(x - 1)(x - 3) = 8",
      "x² - 4x - 5 = 0",
      "x₁ = 5, x₂ = -1",
      "Жауабы: 5 және -1",
    ],
    errorStep: 4,
    radatz: "Шартты / ММЖ ескермеу (Domain Error)",
    newman: "Ньюман: Кодтау және тексеру",
    categoryKey: "domain",
    diagnosis: "x - 1 > 0 және x - 3 > 0 (яғни x > 3) шарты тексерілмегендіктен x₂ = -1 бөгде түбірі қалып қойған.",
    socraticHint: "x = -1 мәнін бастапқы log₂(x - 1) өрнегіне қойып көріңізші. Теріс санның логарифмі бар ма?",
    correctSolution: "ММЖ: x > 3\nx² - 4x - 5 = 0 ⇒ x₁ = 5 (жарайды), x₂ = -1 (бөгде түбір)\nЖауабы: x = 5",
    remedialPrompt: "Бекіту: log₃(x - 4) = 2 теңдеуінің түбірі x нешеге тең?",
    remedialAnswer: "13",
  },
  {
    id: "g11-integral",
    grade: 11,
    title: "Анықталған интеграл және Ньютон-Лейбниц формуласы",
    section: "Интеграл",
    importance: "high",
    commonMistake: "Шектерді қойғанда F(a) - F(b) деп төменгі шектен жоғарғы шекті азайту",
    sampleProblem: "∫₀² (3x²) dx анықталған интегралын есептеңіз",
    sampleSteps: ["Алғашқы функция: F(x) = x³", "F(0) - F(2) = 0³ - 2³ = -8"],
    errorStep: 1,
    radatz: "Процедуралық қате (Ньютон-Лейбниц шектерінің реті)",
    newman: "Ньюман: Процесс дағдылары",
    categoryKey: "procedural",
    diagnosis: "Ньютон-Лейбниц формуласында жоғарғы шектен төменгі шек азайтылуы тиіс: F(b) - F(a).",
    socraticHint: "y = 3x² функциясы [0; 2] аралығында тек оң мән қабылдайды. Оң функцияның графигі астындағы аудан теріс (-8) болуы мүмкін бе?",
    correctSolution: "F(x) = x³\nF(2) - F(0) = 2³ - 0³ = 8",
    remedialPrompt: "Бекіту: ∫₀³ (2x) dx интегралының мәні нешеге тең?",
    remedialAnswer: "9",
  },
  {
    id: "g11-prob",
    grade: 11,
    title: "Ықтималдықтар теориясы және комбинаторика негіздері",
    section: "Ықтималдық",
    importance: "medium",
    commonMistake: "Тәуелсіз оқиғалардың бір мезгілде орындалу ықтималдығын көбейтудің орнына қосу",
    sampleProblem: "Тиынды екі рет лақтырғанда екеуінде де «елтаңба» түсу ықтималдығын табыңыз",
    sampleSteps: ["P(A) = 1/2, P(B) = 1/2", "P = 1/2 + 1/2 = 1"],
    errorStep: 1,
    radatz: "Тұжырымдамалық қате (Қосу мен көбейту теоремасын шатастыру)",
    newman: "Ньюман: Түрлендіру",
    categoryKey: "conceptual",
    diagnosis: "Екі тәуелсіз оқиғаның қатар орындалу ықтималдығы P(A)·P(B) = 1/4 орнына қосылып, 100% (1) шығып кеткен.",
    socraticHint: "Ықтималдық 1-ге тең болса, екі рет лақтырғанда әрқашан тек елтаңба түседі деген сөз. Барлық 4 нұсқаны (ЕЕ, ЕС, СЕ, СС) санап көріңізші.",
    correctSolution: "Барлық нұсқалар: 4 (ЕЕ, ЕС, СЕ, СС)\nҚолайлысы: 1 (ЕЕ)\nP = 1/2 · 1/2 = 1/4 = 0,25",
    remedialPrompt: "Бекіту: Үш рет тиын лақтырғанда үшеуінде де елтаңба түсу ықтималдығы ондық бөлшекпен неше? (мыс: 0.125):",
    remedialAnswer: "0.125",
  },
];

// Generate a realistic student notebook photo data URL on canvas for 1-click photo demo!
export function createDemoNotebookImage(role: "student" | "teacher"): string {
  const canvas = document.createElement("canvas");
  canvas.width = 680;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Graph paper background
  ctx.fillStyle = "#fdfcf7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#e0e7ff";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Red margin line
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(58, canvas.height);
  ctx.stroke();

  // Handwritten-style math work
  ctx.fillStyle = "#1e1b4b";
  ctx.font = "600 19px 'JetBrains Mono', monospace";
  ctx.fillText(
    role === "teacher" ? "Оқушы: Данияр Қ. (8Б сынып) — Үй жұмысы №4" : "Менің дәптерім — Алгебра 8-сынып",
    76,
    46
  );

  ctx.font = "500 22px 'JetBrains Mono', monospace";
  ctx.fillStyle = "#1d4ed8";
  ctx.fillText("Есеп:  x² - 5x - 6 = 0", 76, 98);
  ctx.fillText("1) a = 1,  b = -5,  c = -6", 76, 150);
  ctx.fillText("2) D = (-5)² - 4 · 1 · 6 = 25 - 24 = 1", 76, 202);
  ctx.fillText("3) x₁ = (5 + 1) / 2 = 3", 76, 254);
  ctx.fillText("4) x₂ = (5 - 1) / 2 = 2", 76, 306);
  ctx.fillText("Жауабы: x₁ = 3,  x₂ = 2", 76, 362);

  return canvas.toDataURL("image/png");
}
