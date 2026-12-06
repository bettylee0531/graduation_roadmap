export type CourseGroup = "edutech" | "english" | "teaching";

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
  { id: "26-1", label: "26-1", short: "26-1", kind: "regular", semester: 1 },
  { id: "26-2", label: "26-2", short: "26-2", kind: "regular", semester: 2 },
  { id: "26-w", label: "26 겨울 · 서울대", short: "26겨울", kind: "season", semester: null },
  { id: "27-1", label: "27-1", short: "27-1", kind: "regular", semester: 1 },
  { id: "27-s", label: "27 여름", short: "27여름", kind: "season", semester: null },
  { id: "27-2", label: "27-2", short: "27-2", kind: "regular", semester: 2 },
  { id: "27-w", label: "27 겨울", short: "27겨울", kind: "season", semester: null },
  { id: "28-1", label: "28-1", short: "28-1", kind: "regular", semester: 1 },
  { id: "28-s", label: "28 여름", short: "28여름", kind: "season", semester: null },
  { id: "28-2", label: "28-2", short: "28-2", kind: "regular", semester: 2 },
  { id: "28-w", label: "28 겨울", short: "28겨울", kind: "season", semester: null },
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

export interface RequirementTargets {
  totalCredits: number;
  transferCredits: number;
  edutechMajor: number;
  edutechRequiredCourses: number;
  englishMajor: number;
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
  serviceHours: number;
  personality: number;
  firstAid: number;
  gender: number;
  seniorTerm: TermId;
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

export interface AppState {
  version: 1;
  placements: Placement[];
  customCourses: Course[];
  targets: RequirementTargets;
  scales: GradeScales;
  nonCredit: NonCreditState;
  tagOverrides: Record<string, string[]>;
  extraCredit: Partial<Record<TermId, boolean>>;
}

export const GRADE_LETTERS = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P"] as const;
