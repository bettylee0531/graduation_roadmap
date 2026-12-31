import type {
  AppState,
  CoursePlan,
  DateItem,
  EnglishScores,
  GradeScales,
  NonCreditState,
  Placement,
  RequirementTargets,
} from "./types.ts";

export const DEFAULT_PLAN_ID = "plan-a";
export const DEFAULT_PLAN_NAME = "A안";

export interface FactItem {
  title: string;
  body: string;
}

export const confirmedDecisions: FactItem[] = [
  {
    title: "서울대 겨울 계절학기 세 과목은 교직으로 인정",
    body: "교육심리, 교육평가, 디지털교육은 서울대학교 겨울 계절학기로 수강해도 교직 학점으로 인정된다. 권장 계획의 26겨울에 이 세 과목을 넣어 두었다. 교육심리와 교육평가는 교직이론, 디지털교육은 교직소양이다.",
  },
  {
    title: "창의성과교육은 듣지 않음",
    body: "교직이론에서 고를 수 있는 과목일 뿐이라 이수하지 않는다. 학과에 따로 확인할 일이 아니다.",
  },
  {
    title: "교직은 22학점",
    body: "교직이론 12학점, 교직소양 6학점, 교육실습 영역 4학점을 합쳐 22학점이다. 교육실습 영역은 교육실습 2학점, 교육봉사1 1학점, 현장참관실습 1학점이다. 교육봉사2는 넣지 않는다.",
  },
  {
    title: "원어강의",
    body: "영어교육 원어강의는 26-2 영어작문으로 충족한다. 교육공학은 미래사회와교육을 수강할 예정이다. 영어 과목명만으로 다른 과목을 원어로 치지 않는다.",
  },
  {
    title: "교육공학 원어강의는 미래사회와교육",
    body: "영어교육 원어강의는 26-2 영어작문으로 충족한다. 교육공학은 미래사회와교육을 원어강의로 수강할 예정이며, 권장 계획의 27-1에 넣었다. 학사운영세칙 제2조의2 제1항(2026.7.14. 개정)으로 교육공학 원어 요건 면제 여부도 함께 적어 두었다.",
  },
  {
    title: "교육공학 졸업작품·실기는 나중에 따로 제출",
    body: "졸업작품(실기)은 수업 학점이 아니다. 나중에 구글 드라이브로 별도 제출한다. 교직 체크리스트에 미제출로 올려 두었고, 제출하면 직접 완료로 바꿀 수 있다.",
  },
  {
    title: "교육방법및교육공학은 이번 계획에서 빼 두었다",
    body: "교직이론 교육방법및교육공학은 목록에 남아 있다. 들으면 2학점은 교직으로만 세고, 교육공학 전공 50학점에는 들어가지 않는다. 이번 권장 계획에는 넣지 않았고, 교직이론 6과목 12학점은 다른 과목으로 채운다.",
  },
  {
    title: "교직 학점은 전공 학점에 넣지 않음",
    body: "교직 과목 학점은 교직 요건에만 들어간다. 교육공학 전공 50학점과 영어교육 다전공 50학점에는 들어가지 않는다. 한 과목이 여러 요건을 채울 수는 있지만, 졸업 총학점에서는 한 번만 센다.",
  },
  {
    title: "교육실습 4학점의 구성과 봉사 시간",
    body: "교육실습 2학점, 교육봉사1 1학점(30시간), 현장참관실습 1학점이다. 현장참관실습은 영어교육과 필수다. 교육봉사는 20시간을 마쳤다. 12월 4일과 12월 11일을 마치면 28시간이고, 금요일에 4시간이 한 번 더 있다.",
  },
  {
    title: "비교과 횟수",
    body: "2026-12-01 기준 적·인성검사 2회 중 1회, 응급처치·심폐소생술 2회 중 0회, 성인지교육 4회 중 1회, 교육봉사1 30시간 중 20시간이다. 교육공학 졸업작품은 구글 드라이브로 제출하고, 영어 공인성적은 아직 입력 전이다.",
  },
  {
    title: "남은 학기와 교직다전공 신청",
    body: "2026 편입생이며 24학번 기준으로 1년을 더 다녀 2029년 2월 졸업 예정이다. 남은 정규학기는 27-1, 27-2, 28-1, 28-2이고 28-2에 졸업한다. 정규학기 기본 상한은 19학점이다. 직전 재학학기에 15학점 이상, 평점 3.7 이상이면 추가학점으로 22학점까지 들을 수 있다. 교직다전공은 2027년 4월에 신청한다.",
  },
  {
    title: "편입 76학점에는 전공이 없다",
    body: "인정된 76학점은 전공이 아니다. 시트1의 전체 198은 기존인정 76 + 교공 50 + 영교 50 + 교직 22다. 26-1 19학점과 26-2 22학점을 더하면 117학점이다.",
  },
  {
    title: "영어교육은 전필·전선으로 나누지 않는다",
    body: "영어교육 다전공은 50학점이면 된다. 그 안에 기본이수 7과목 21학점과 교과교육 3과목 9학점이 들어간다. 목록의 전필·전선 표시는 과목 자료일 뿐이고, 영어교육 과목을 전필이라서 반드시 들어야 하는 요건은 아니다.",
  },
];

export const openQuestions: FactItem[] = [
  {
    title: "letter 성적을 100점 만점으로 바꾸는 표",
    body: "전공 75점, 교직 80점 비교에 쓰는 환산표는 공식 표를 확인하지 못했다. 설정 화면의 숫자는 가정이고 바로 고칠 수 있다.",
  },
  {
    title: "교육공학 선수과목",
    body: "영어교육 선수 체인만 시트에 있다. 교육공학 과목의 선수 체인은 확인된 목록이 없어 경고를 걸지 않았다. 영어교육 선수는 졸업 필수 과목 목록이 아니라, 뒤 과목을 들을 때 앞 과목을 먼저 이수해야 하는 순서 조건이다.",
  },
  {
    title: "현장참관실습 개설 학기",
    body: "시트 메모는 1학기 개설이고, 교육과정 그리드는 3-1·2다. 화면은 1학기가 아니면 경고한다.",
  },
];

export const prereqChains: string[][] = [
  ["영어교육학입문", "영어교육론", "영어교육방법론", "영어평가"],
  ["영어교육론", "영어읽기쓰기지도법", "영어평가"],
  ["영어학개론", "교사를위한영어구문론", "영어학세미나"],
  ["영어수업설계및실기1", "영어수업설계및실기3"],
  ["영어수업설계및실기2", "영어수업설계및실기3"],
];

export const sources: Array<{ label: string; href: string; note: string }> = [
  {
    label: "본인 시트 「졸업학점계산」",
    href: "https://docs.google.com/spreadsheets/d/1k0Fy0G476bGlhdoZyl7IAo99l7C4wDLZ5ImT5JCAiSc/edit",
    note: "시트1 졸업요건·수강, 시트3 2024·2026 교공 및 영교 목록, 시트2 2024 교공 영문명. 학점 계산의 기준.",
  },
  {
    label: "2025 요람, 교육공학과 졸업요건",
    href: "https://www.konkuk.ac.kr/bulletins25/28031/subview.do",
    note: "졸업 140학점. 다전공일 때 전필 21학점, 전공 50학점.",
  },
  {
    label: "2024 요람, 교직 이수기준",
    href: "https://www.konkuk.ac.kr/bulletins24/30420/subview.do",
    note: "교직이론·소양·실습 과목. 유경이 확정한 합계는 22학점, 실습 영역 4학점이다.",
  },
  {
    label: "2024 요람, 교직 기타 요건",
    href: "https://www.konkuk.ac.kr/bulletins24/30421/subview.do",
    note: "전공 평균 75점, 교직 평균 80점, 적인성 2회, 응급처치 2회, 성인지교육.",
  },
  {
    label: "교직과정 이수",
    href: "https://www.konkuk.ac.kr/konkuk/2402/subview.do",
    note: "교육실습은 4학년 1학기. 교육봉사 1학점당 30시간. 사범대 성인지교육 4회.",
  },
  {
    label: "2026 신입생 가이드북",
    href: "https://www.konkuk.ac.kr/sites/konkuk/down/konkuk_guide_freshman_2026.pdf",
    note: "가이드북의 일반 기준. 교육공학 면제는 아래 세칙이 우선한다.",
  },
  {
    label: "학사운영세칙 제2조의2",
    href: "https://rule.konkuk.ac.kr/lmxsrv/law/lawFullContent.do?SEQ=410&SEQ_HISTORY=3791",
    note: "2026.7.14. 개정. 제2조의2 제1항으로 교육공학은 원어강의 요건 면제.",
  },
  {
    label: "교직 설치학과와 표시과목",
    href: "https://www.konkuk.ac.kr/konkuk/2400/subview.do",
    note: "교육공학과는 교육학, 영어교육과는 영어.",
  },
];

export const DEFAULT_TARGETS: RequirementTargets = {
  totalCredits: 198,
  transferCredits: 76,
  edutechMajor: 50,
  edutechRequiredCourses: 7,
  edutechElective: 29,
  englishMajor: 50,
  eduBasicCourses: 7,
  eduBasicCredits: 21,
  engBasicCourses: 7,
  engBasicCredits: 21,
  subjectEduCourses: 3,
  subjectEduCredits: 9,
  theoryCredits: 12,
  theoryCourses: 6,
  dispositionCredits: 6,
  practiceCredits: 4,
  teachingTotal: 22,
  nativeEdutech: 1,
  nativeEnglish: 1,
  majorScore: 75,
  teachingScore: 80,
  regularCreditCap: 19,
  extraCreditBonus: 3,
  extraCreditGpa: 3.7,
  extraCreditMinCredits: 15,
  serviceHours: 30,
  personality: 2,
  firstAid: 2,
  gender: 4,
  seniorTerm: "28-1",
  toeic: 850,
  toefl: 98,
  ielts: 7,
  teps: 337,
};

export const DEFAULT_TO_100: Record<string, number> = {
  "A+": 95,
  A: 90,
  "B+": 85,
  B: 80,
  "C+": 75,
  C: 70,
  "D+": 65,
  D: 60,
  F: 0,
};

export const DEFAULT_TO_GPA: Record<string, number> = {
  "A+": 4.5,
  A: 4.0,
  "B+": 3.5,
  B: 3.0,
  "C+": 2.5,
  C: 2.0,
  "D+": 1.5,
  D: 1.0,
  F: 0,
};

export const DEFAULT_SCALES: GradeScales = {
  to100: DEFAULT_TO_100,
  toGpa: DEFAULT_TO_GPA,
};

export const DEFAULT_NONCREDIT: NonCreditState = {
  personality: 1,
  firstAid: 0,
  gender: 1,
  serviceHours: 20,
  capstone: "pending",
  doubleMajor: "pending",
};

export const DEFAULT_ENGLISH_SCORES: EnglishScores = {
  toeic: "",
  toefl: "",
  ielts: "",
  teps: "",
};

export const DEFAULT_DATES: DateItem[] = [
  { id: "d1", date: "2027-04-01", title: "교직다전공(영어) 신청", note: "2027년 4월, 1년에 1번" },
  { id: "d2", date: "2026-12-01", title: "비학점 요건 기준일", note: "적·인성 1/2, 응급처치 0/2, 성인지 1/4, 교육봉사 20/30시간" },
  { id: "d3", date: "2027-02-01", title: "서울대 계절학기 성적 반영 확인", note: "교육심리·교육평가·디지털교육 교직 인정" },
  { id: "d4", date: "2028-03-01", title: "교육실습 신청·이수", note: "4학년 1학기에만 개설" },
];

function placed(
  courseId: string,
  term: Placement["term"],
  status: Placement["status"],
  grade: string | null = null,
): Placement {
  return { courseId, term, status, grade };
}

export const DEFAULT_PLACEMENTS: Placement[] = [
  placed("BHGA18033", "26-1", "completed", "A"),
  placed("BHGA10214", "26-1", "completed", "A+"),
  placed("BHGA11350", "26-1", "completed", "A+"),
  placed("BHGA48037", "26-1", "completed", "B+"),
  placed("BHFA54610", "26-1", "completed", "B+"),
  placed("BHAA09576", "26-1", "completed", "A+"),
  placed("BHAA57311", "26-1", "completed", "B+"),

  placed("BHGA32193", "26-2", "in_progress"),
  placed("BHGA32239", "26-2", "in_progress"),
  placed("BHFA32603", "26-2", "in_progress"),
  placed("BHFA32605", "26-2", "in_progress"),
  placed("BHFA04238", "26-2", "in_progress"),
  placed("BHFA04268", "26-2", "in_progress"),
  placed("BHAA16904", "26-2", "in_progress"),
  placed("BHAA48535", "26-2", "in_progress"),

  placed("BHAA09567", "26-w", "planned"),
  placed("BHAA09574", "26-w", "planned"),
  placed("BHAA65744", "26-w", "planned"),

  placed("BHFA04265", "27-1", "planned"),
  placed("BHFA61439", "27-1", "planned"),
  placed("BHGA48029", "27-1", "planned"),
  placed("BHGA67445", "27-1", "planned"),
  placed("BHAA09613", "27-1", "planned"),
  placed("BHAA39610", "27-1", "planned"),
  placed("BHAA48026", "27-1", "planned"),

  placed("BHAA45082", "27-s", "planned"),

  placed("BHGA48035", "27-2", "planned"),
  placed("BHGA48032", "27-2", "planned"),
  placed("BHGA61361", "27-2", "planned"),
  placed("BHGA26015", "27-2", "planned"),

  placed("BHFA48186", "28-1", "planned"),
  placed("BHGA67442", "28-1", "planned"),
  placed("BHAA09565", "28-1", "planned"),
  placed("BHGA11881", "28-1", "planned"),

  placed("BHAA09564", "28-s", "planned"),

  placed("BHFA47952", "28-2", "planned"),
  placed("BHFA61437", "28-2", "planned"),
  placed("BHGA61360", "28-2", "planned"),
  placed("BHGA50569", "28-2", "planned"),
  placed("BHGA48030", "28-2", "planned"),
];

export const DEFAULT_EXTRA_CREDIT: Partial<Record<Placement["term"], boolean>> = {
  "26-2": true,
  "27-2": true,
  "28-1": true,
  "28-2": true,
};

export function clonePlacements(placements: Placement[]): Placement[] {
  return placements.map((item) => ({ ...item }));
}

export function makePlan(id: string, name: string, placements: Placement[], at = 0): CoursePlan {
  return {
    id,
    name,
    placements: clonePlacements(placements),
    createdAt: at,
    updatedAt: at,
  };
}

export function defaultState(): AppState {
  const placements = clonePlacements(DEFAULT_PLACEMENTS);
  return {
    version: 3,
    placements,
    plans: [makePlan(DEFAULT_PLAN_ID, DEFAULT_PLAN_NAME, placements)],
    selectedPlanId: DEFAULT_PLAN_ID,
    customCourses: [],
    targets: { ...DEFAULT_TARGETS },
    scales: {
      to100: { ...DEFAULT_TO_100 },
      toGpa: { ...DEFAULT_TO_GPA },
    },
    nonCredit: { ...DEFAULT_NONCREDIT },
    tagOverrides: {},
    extraCredit: { ...DEFAULT_EXTRA_CREDIT },
    termCaps: {},
    englishScores: { ...DEFAULT_ENGLISH_SCORES },
    dates: DEFAULT_DATES.map((item) => ({ ...item })),
  };
}
