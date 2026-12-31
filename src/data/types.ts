export type CourseGroup = "edutech" | "english" | "teaching" | "general" | "elective";

export type TermId =
  | "26-1"
  | "26-2"
  | "26-w"
  | "27-1"
  | "27-2"
  | "27-s"
  | "27-w"
  | "28-1"
  | "28-s"
  | "28-2"
  | "28-w";

export type PlacementStatus = "completed" | "in_progress" | "planned";

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  group: CourseGroup;
  division: string;
  yearTerm: string;
  offered: Array<1 | 2>;
  tags: string[];
  prereqs: string[];
  aliases?: string[];
  curriculum?: "2024" | "2026" | "both";
  basicArea?: string;
  seniorSpringOnly?: boolean;
  springOnly?: boolean;
  satisfiesEdutech?: boolean;
  note?: string;
}

export interface TermInfo {
  id: TermId;
  label: string;
  short: string;
  kind: "regular" | "season";
  semester: 1 | 2 | null;
}

export const TERMS: TermInfo[] = [
  { id: "26-1", label: "2026-1", short: "26-1", kind: "regular", semester: 1 },
  { id: "26-2", label: "2026-2", short: "26-2", kind: "regular", semester: 2 },
  { id: "26-w", label: "2026 겨울 · 서울대", short: "26겨울", kind: "season", semester: null },
  { id: "27-1", label: "2027-1", short: "27-1", kind: "regular", semester: 1 },
  { id: "27-s", label: "2027 여름", short: "27여름", kind: "season", semester: null },
  { id: "27-2", label: "2027-2", short: "27-2", kind: "regular", semester: 2 },
  { id: "27-w", label: "2027 겨울", short: "27겨울", kind: "season", semester: null },
  { id: "28-1", label: "2028-1", short: "28-1", kind: "regular", semester: 1 },
  { id: "28-s", label: "2028 여름", short: "28여름", kind: "season", semester: null },
  { id: "28-2", label: "2028-2", short: "28-2", kind: "regular", semester: 2 },
  { id: "28-w", label: "2028 겨울", short: "28겨울", kind: "season", semester: null },
];

export const TERM_INDEX = new Map(TERMS.map((term, index) => [term.id, index]));

export const TAG_LABELS: Record<string, string> = {
  "basic-edu": "교육학 기본이수",
  "basic-eng": "영어 기본이수",
  "subject-edutech": "교육학 교과교육",
  "subject-english": "영어 교과교육",
  theory: "교직이론",
  disposition: "교직소양",
  practice: "교육실습",
  "native-edutech": "교육공학 원어강의",
  "native-english": "영어교육 원어강의",
};

export const EDITABLE_TAGS = Object.keys(TAG_LABELS);

export interface Placement {
  courseId: string;
  term: TermId;
  status: PlacementStatus;
  grade: string | null;
}

export interface CoursePlan {
  id: string;
  name: string;
  placements: Placement[];
  createdAt: number;
  updatedAt: number;
}

/** 이미 끝났거나 지금 듣고 있는 학기. 모든 안이 같이 쓴다. */
export const SHARED_TERM_IDS: TermId[] = ["26-1", "26-2"];

export interface RequirementTargets {
  totalCredits: number;
  transferCredits: number;
  edutechMajor: number;
  edutechRequiredCourses: number;
  englishMajor: number;
  edutechElective: number;
  eduBasicCourses: number;
  eduBasicCredits: number;
  engBasicCourses: number;
  engBasicCredits: number;
  subjectEduCourses: number;
  subjectEduCredits: number;
  theoryCredits: number;
  theoryCourses: number;
  dispositionCredits: number;
  practiceCredits: number;
  teachingTotal: number;
  nativeEdutech: number;
  nativeEnglish: number;
  majorScore: number;
  teachingScore: number;
  regularCreditCap: number;
  extraCreditBonus: number;
  extraCreditGpa: number;
  extraCreditMinCredits: number;
  serviceHours: number;
  personality: number;
  firstAid: number;
  gender: number;
  seniorTerm: TermId;
  toeic: number;
  toefl: number;
  ielts: number;
  teps: number;
}

export interface GradeScales {
  to100: Record<string, number>;
  toGpa: Record<string, number>;
}

export interface NonCreditState {
  personality: number;
  firstAid: number;
  gender: number;
  serviceHours: number;
  capstone: "pending" | "done";
  doubleMajor: "pending" | "done";
}

export interface EnglishScores {
  toeic: string;
  toefl: string;
  ielts: string;
  teps: string;
}

export interface DateItem {
  id: string;
  date: string;
  title: string;
  note: string;
}

export interface AppState {
  version: 3;
  placements: Placement[];
  plans: CoursePlan[];
  selectedPlanId: string;
  customCourses: Course[];
  targets: RequirementTargets;
  scales: GradeScales;
  nonCredit: NonCreditState;
  tagOverrides: Record<string, string[]>;
  extraCredit: Partial<Record<TermId, boolean>>;
  termCaps: Partial<Record<TermId, number>>;
  englishScores: EnglishScores;
  dates: DateItem[];
}

export const GRADE_LETTERS = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P"] as const;

export const GROUP_LABELS: Record<CourseGroup, string> = {
  edutech: "교육공학",
  english: "영어교육",
  teaching: "교직",
  general: "교양",
  elective: "일반선택",
};
