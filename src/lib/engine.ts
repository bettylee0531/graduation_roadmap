import { CATALOG, SNU_WINTER_IDS } from "../data/catalog.ts";
import type {
  AppState,
  Course,
  Placement,
  PlacementStatus,
  TermId,
} from "../data/types.ts";
import { TERM_INDEX, TERMS } from "../data/types.ts";

export interface Bucket {
  completed: number;
  inProgress: number;
  planned: number;
}

export interface Metric {
  id: string;
  label: string;
  note?: string;
  credits?: { bucket: Bucket; target: number };
  count?: { bucket: Bucket; target: number; unit: string };
  met: boolean;
}

export interface Warning {
  id: string;
  tone: "bad" | "info";
  termId?: TermId;
  courseId?: string;
  text: string;
}

export interface Average {
  points: number;
  credits: number;
  value: number;
}

export interface ExtraCreditCheck {
  termId: TermId;
  previous: TermId | null;
  credits: number;
  gpa: number | null;
  status: "na" | "eligible" | "ineligible" | "unknown";
}

export interface SimStep {
  termId: TermId;
  label: string;
  total: number;
  edu: number;
  eng: number;
  teach: number;
  totalOk: boolean;
  eduOk: boolean;
  engOk: boolean;
  teachOk: boolean;
}

export interface Simulation {
  steps: SimStep[];
  gradTerm: string | null;
  eduTerm: string | null;
  engTerm: string | null;
  teachTerm: string | null;
  licenseTerm: string | null;
}

export interface Report {
  metrics: Metric[];
  warnings: Warning[];
  gpa: {
    overall: Average | null;
    edutech: Average | null;
    english: Average | null;
    teaching: Average | null;
    major100: Average | null;
    edutech100: Average | null;
    english100: Average | null;
    teaching100: Average | null;
    majorOk: boolean | null;
    teachingOk: boolean | null;
  };
  simulation: Simulation;
  termCredits: Record<TermId, number>;
  extraCredit: ExtraCreditCheck[];
  totalThrough262: number;
  totalPlanned: number;
  nativeEnglishState: "done" | "in_progress" | "planned" | "missing";
  unmetPlan: string[];
  unmetLife: string[];
}

const emptyBucket = (): Bucket => ({ completed: 0, inProgress: 0, planned: 0 });

function add(bucket: Bucket, status: PlacementStatus, amount: number) {
  if (status === "completed") bucket.completed += amount;
  else if (status === "in_progress") bucket.inProgress += amount;
  else bucket.planned += amount;
}

export function filled(bucket: Bucket) {
  return bucket.completed + bucket.inProgress + bucket.planned;
}

export function coursesIn(state: AppState): Course[] {
  return [...CATALOG, ...state.customCourses];
}

export function tagsOf(course: Course, state: AppState): string[] {
  return state.tagOverrides[course.id] ?? course.tags;
}

function earns(placement: Placement): boolean {
  return placement.grade !== "F";
}

function statusRank(status: PlacementStatus) {
  if (status === "completed") return 2;
  if (status === "in_progress") return 1;
  return 0;
}

function better(a: PlacementStatus, b: PlacementStatus): PlacementStatus {
  return statusRank(a) >= statusRank(b) ? a : b;
}

interface Counted {
  credits: Bucket;
  courses: Bucket;
}

function countTagged(
  rows: Array<{ course: Course; placement: Placement; tags: string[] }>,
  tag: string,
  mode: "credits" | "courses" | "areas",
): Counted {
  const credits = emptyBucket();
  const courses = emptyBucket();
  const areas = new Map<string, { status: PlacementStatus; credits: number }>();

  for (const row of rows) {
    if (!row.tags.includes(tag) || !earns(row.placement)) continue;
    add(credits, row.placement.status, row.course.credits);
    if (mode === "areas") {
      const key = row.course.basicArea ?? row.course.id;
      const prev = areas.get(key);
      if (!prev) {
        areas.set(key, { status: row.placement.status, credits: row.course.credits });
      } else {
        prev.status = better(prev.status, row.placement.status);
        prev.credits += row.course.credits;
      }
    } else {
      add(courses, row.placement.status, 1);
    }
  }

  if (mode === "areas") {
    for (const area of areas.values()) add(courses, area.status, 1);
  }
  return { credits, courses };
}

function averageOf(
  rows: Array<{ course: Course; placement: Placement }>,
  scale: Record<string, number>,
  accept: (course: Course) => boolean,
): Average | null {
  let points = 0;
  let credits = 0;
  for (const row of rows) {
    if (row.placement.status !== "completed") continue;
    if (!accept(row.course)) continue;
    const grade = row.placement.grade;
    if (!grade || !(grade in scale)) continue;
    points += scale[grade] * row.course.credits;
    credits += row.course.credits;
  }
  if (credits === 0) return null;
  return { points, credits, value: points / credits };
}

function nativeState(
  rows: Array<{ course: Course; placement: Placement; tags: string[] }>,
  tag: string,
): "done" | "in_progress" | "planned" | "missing" {
  let state: "done" | "in_progress" | "planned" | "missing" = "missing";
  for (const row of rows) {
    if (!row.tags.includes(tag) || !earns(row.placement)) continue;
    if (row.placement.status === "completed") return "done";
    if (row.placement.status === "in_progress") state = "in_progress";
    else if (state === "missing") state = "planned";
  }
  return state;
}

function metricMet(metric: Pick<Metric, "credits" | "count">) {
  const creditOk = metric.credits ? filled(metric.credits.bucket) >= metric.credits.target : true;
  const countOk = metric.count ? filled(metric.count.bucket) >= metric.count.target : true;
  return creditOk && countOk;
}

export function evaluate(state: AppState): Report {
  const byId = new Map(coursesIn(state).map((course) => [course.id, course]));
  const placementByCourse = new Map(state.placements.map((item) => [item.courseId, item]));
  const rows = state.placements.flatMap((placement) => {
    const course = byId.get(placement.courseId);
    if (!course) return [];
    return [{ course, placement, tags: tagsOf(course, state) }];
  });

  const termCredits = Object.fromEntries(TERMS.map((term) => [term.id, 0])) as Record<TermId, number>;
  for (const row of rows) termCredits[row.placement.term] += row.course.credits;

  const earning = rows.filter((row) => earns(row.placement));
  const sumCredits = (pick: (row: (typeof earning)[number]) => boolean, terms?: TermId[]) =>
    earning.reduce((sum, row) => {
      if (!pick(row)) return sum;
      if (terms && !terms.includes(row.placement.term)) return sum;
      return sum + row.course.credits;
    }, 0);

  const totalThrough262 =
    state.targets.transferCredits + sumCredits(() => true, ["26-1", "26-2"]);
  const totalPlanned = state.targets.transferCredits + sumCredits(() => true);

  const edutechCredits = emptyBucket();
  const englishCredits = emptyBucket();
  const teachingCredits = emptyBucket();
  const requiredCourses = emptyBucket();
  const edutechRequiredCredits = emptyBucket();
  const edutechElectiveCredits = emptyBucket();
  const englishRequiredCredits = emptyBucket();
  const englishElectiveCredits = emptyBucket();
  for (const row of earning) {
    if (row.course.group === "edutech") {
      add(edutechCredits, row.placement.status, row.course.credits);
      if (row.course.division === "전필" && row.course.curriculum !== "2024") {
        add(requiredCourses, row.placement.status, 1);
        add(edutechRequiredCredits, row.placement.status, row.course.credits);
      } else if (row.course.division === "전선") {
        add(edutechElectiveCredits, row.placement.status, row.course.credits);
      }
    } else if (row.course.group === "english") {
      add(englishCredits, row.placement.status, row.course.credits);
      if (row.course.division === "전필") add(englishRequiredCredits, row.placement.status, row.course.credits);
      else add(englishElectiveCredits, row.placement.status, row.course.credits);
    } else if (row.course.group === "teaching") {
      add(teachingCredits, row.placement.status, row.course.credits);
    }
  }

  const basicEdu = countTagged(earning, "basic-edu", "areas");
  const basicEng = countTagged(earning, "basic-eng", "areas");
  const subjectEdu = countTagged(earning, "subject-edutech", "courses");
  const subjectEng = countTagged(earning, "subject-english", "courses");
  const theory = countTagged(earning, "theory", "courses");
  const disposition = countTagged(earning, "disposition", "courses");
  const practice = countTagged(earning, "practice", "courses");
  const nativeEdu = countTagged(earning, "native-edutech", "courses");
  const nativeEng = countTagged(earning, "native-english", "courses");

  const totalBucket = emptyBucket();
  totalBucket.completed += state.targets.transferCredits;
  for (const row of earning) add(totalBucket, row.placement.status, row.course.credits);

  const life = (id: string, label: string, value: number, target: number, unit: string, note?: string): Metric => {
    const bucket = emptyBucket();
    bucket.completed = value;
    const item: Metric = {
      id,
      label,
      note,
      count: { bucket, target, unit },
      met: value >= target,
    };
    return item;
  };

  const metrics: Metric[] = [
    {
      id: "total",
      label: "총학점",
      note: "시트1 전체 198 = 기존인정 76 + 교공 50 + 영교 50 + 교직 22. 같은 과목은 한 번만 센다.",
      credits: { bucket: totalBucket, target: state.targets.totalCredits },
      met: false,
    },
    {
      id: "edutech",
      label: "교육공학 졸업전공",
      note: "졸업용 전필·전선 50학점. 영어교육 다전공 학점과 교직 학점은 넣지 않는다.",
      credits: { bucket: edutechCredits, target: state.targets.edutechMajor },
      met: false,
    },
    {
      id: "edutech-required",
      label: "교육공학 전필",
      note: "시트1 졸업요건 전필 21학점, 7과목. 2026 교육과정 기준이다.",
      credits: { bucket: edutechRequiredCredits, target: 21 },
      count: { bucket: requiredCourses, target: state.targets.edutechRequiredCourses, unit: "과목" },
      met: false,
    },
    {
      id: "edutech-elective",
      label: "교육공학 전선",
      note: "시트1 졸업요건 전선 29학점. 2026 목록은 전선 10과목을 고르면 된다.",
      credits: { bucket: edutechElectiveCredits, target: state.targets.edutechElective },
      met: false,
    },
    {
      id: "english",
      label: "영어교육 다전공",
      note: "교원자격 전공 50학점. 전필 21과 전선 29가 이 안에 들어간다. 교육공학 학점이 아니다.",
      credits: { bucket: englishCredits, target: state.targets.englishMajor },
      met: false,
    },
    {
      id: "english-required",
      label: "영어교육 전필",
      note: "시트 목록의 전필 7과목 21학점. 다전공 50 안에 포함된다.",
      credits: { bucket: englishRequiredCredits, target: state.targets.englishRequiredInside },
      met: false,
    },
    {
      id: "english-elective",
      label: "영어교육 전선",
      credits: { bucket: englishElectiveCredits, target: state.targets.englishElective },
      met: false,
    },
    {
      id: "basic-edu",
      label: "교육학 기본이수",
      note: "시트1에 9과목이 있고, 자격 최소는 그중 7과목 21학점이다. 교직 과목이어도 영역 학점에는 들어가며 전공 50에는 들어가지 않는다.",
      credits: { bucket: basicEdu.credits, target: state.targets.eduBasicCredits },
      count: { bucket: basicEdu.courses, target: state.targets.eduBasicCourses, unit: "영역" },
      met: false,
    },
    {
      id: "basic-eng",
      label: "영어 기본이수",
      note: "시트1에 9과목이 있고, 자격 최소는 그중 7과목 21학점이다. 독해는 독해2만 목록에 있다.",
      credits: { bucket: basicEng.credits, target: state.targets.engBasicCredits },
      count: { bucket: basicEng.courses, target: state.targets.engBasicCourses, unit: "영역" },
      met: false,
    },
    {
      id: "subject-edutech",
      label: "교육학 교과교육",
      note: "시트1 교과교육 3과목 9학점. 평생교육론, 교육공학논리및논술, 교육공학교재연구및지도법.",
      credits: { bucket: subjectEdu.credits, target: state.targets.subjectEduCredits },
      count: { bucket: subjectEdu.courses, target: state.targets.subjectEduCourses, unit: "과목" },
      met: false,
    },
    {
      id: "subject-english",
      label: "영어 교과교육",
      note: "시트1 교과교육 3과목 9학점. 영어교육론, 영어교재연구및지도법, 영어논리및논술.",
      credits: { bucket: subjectEng.credits, target: state.targets.subjectEduCredits },
      count: { bucket: subjectEng.courses, target: state.targets.subjectEduCourses, unit: "과목" },
      met: false,
    },
    {
      id: "theory",
      label: "교직이론",
      credits: { bucket: theory.credits, target: state.targets.theoryCredits },
      count: { bucket: theory.courses, target: state.targets.theoryCourses, unit: "과목" },
      met: false,
    },
    {
      id: "disposition",
      label: "교직소양",
      note: "학교폭력예방, 교직실무, 특수교육학개론, 디지털교육.",
      credits: { bucket: disposition.credits, target: state.targets.dispositionCredits },
      met: false,
    },
    {
      id: "practice",
      label: "교육실습 영역",
      note: "교육실습 2 + 교육봉사1 1 + 현장참관실습 1. 현장참관은 영어교육과 필수.",
      credits: { bucket: practice.credits, target: state.targets.practiceCredits },
      met: false,
    },
    {
      id: "teaching-total",
      label: "교직 합계",
      note: "이론 12 + 소양 6 + 실습 영역 4. 이론을 더 들으면 22를 넘길 수 있다.",
      credits: { bucket: teachingCredits, target: state.targets.teachingTotal },
      met: false,
    },
    {
      id: "native-english",
      label: "영어교육 원어강의",
      note: "26-2 영어작문. 통과해야 완료다.",
      count: { bucket: nativeEng.courses, target: state.targets.nativeEnglish, unit: "과목" },
      met: false,
    },
    {
      id: "native-edutech",
      label: "교육공학 원어강의",
      note: "미래사회와교육을 27-1에 원어강의로 수강할 예정이다.",
      count: { bucket: nativeEdu.courses, target: state.targets.nativeEdutech, unit: "과목" },
      met: false,
    },
    life("personality", "교직 적·인성검사", state.nonCredit.personality, state.targets.personality, "회"),
    life("first-aid", "응급처치·심폐소생술", state.nonCredit.firstAid, state.targets.firstAid, "회"),
    life("gender", "성인지교육", state.nonCredit.gender, state.targets.gender, "회", "사범대학 4회 중 1회 완료."),
    life("service-hours", "교육봉사 시간", state.nonCredit.serviceHours, state.targets.serviceHours, "시간", "20시간 완료. 12/4·12/11이면 28시간, 금요일 4시간이 한 번 더 있다. 기준은 30시간."),
    life(
      "double-major",
      "교직다전공 신청",
      state.nonCredit.doubleMajor === "done" ? 1 : 0,
      1,
      "건",
      "2027년 4월 신청.",
    ),
    life(
      "capstone",
      "교육공학 졸업작품·실기",
      state.nonCredit.capstone === "done" ? 1 : 0,
      1,
      "건",
      "학점이 아니다. 나중에 구글 드라이브로 제출한다.",
    ),
    life(
      "english-score",
      "영어 공인성적",
      englishScoreMet(state) ? 1 : 0,
      1,
      "건",
      "TOEIC·TOEFL·IELTS·TEPS 중 하나를 기준 이상으로 입력한다.",
    ),
  ];

  for (const item of metrics) item.met = metricMet(item);

  const nativeEnglishState = nativeState(rows, "native-english");
  const planIds = new Set(["total", "edutech", "edutech-required", "edutech-elective", "english", "english-required", "english-elective", "basic-edu", "basic-eng", "subject-edutech", "subject-english", "theory", "disposition", "practice", "teaching-total", "native-english", "native-edutech"]);
  const lifeIds = new Set(["personality", "first-aid", "gender", "service-hours", "capstone", "double-major", "english-score"]);
  const unmetPlan = metrics.filter((item) => planIds.has(item.id) && !item.met).map((item) => item.label);
  const unmetLife = metrics.filter((item) => lifeIds.has(item.id) && !item.met).map((item) => item.label);

  const extraCredit = TERMS.filter((term) => term.kind === "regular").map((term) =>
    checkExtraCredit(state, term.id),
  );
  const extraByTerm = new Map(extraCredit.map((item) => [item.termId, item]));
  const warnings: Warning[] = [];
  for (const term of TERMS) {
    if (term.kind !== "regular") continue;
    const base = state.termCaps[term.id] ?? state.targets.regularCreditCap;
    const raised = Boolean(state.extraCredit[term.id]);
    const bonus = state.targets.extraCreditBonus;
    const limit = raised ? base + bonus : base;
    const credits = termCredits[term.id];
    if (credits > limit) {
      warnings.push({
        id: `cap-${term.id}`,
        tone: "bad",
        termId: term.id,
        text: raised
          ? `${term.label}이 ${credits}학점이다. 추가학점을 켜도 ${limit}학점까지다.`
          : `${term.label}이 ${credits}학점이다. 기본 상한은 ${base}학점이고, 추가학점을 켜면 ${base + bonus}학점까지다.`,
      });
    } else if (raised && credits > base) {
      const check = extraByTerm.get(term.id);
      if (check?.status === "ineligible") {
        warnings.push({
          id: `extra-${term.id}`,
          tone: "bad",
          termId: term.id,
          text: `${term.label} 추가학점 자격이 없다. 직전 학기 ${check.credits}학점, 평점 ${check.gpa?.toFixed(2) ?? "-"}. 15학점 이상과 평점 3.7 이상이 필요하다.`,
        });
      } else if (check?.status === "unknown") {
        warnings.push({
          id: `extra-${term.id}`,
          tone: "info",
          termId: term.id,
          text: `${term.label} 추가학점은 성적 입력 후 확인.`,
        });
      }
    }
  }

  for (const row of rows) {
    const term = TERMS[TERM_INDEX.get(row.placement.term) ?? 0];
    if (row.course.seniorSpringOnly && row.placement.term !== state.targets.seniorTerm) {
      const senior = TERMS.find((item) => item.id === state.targets.seniorTerm);
      warnings.push({
        id: `senior-${row.course.id}`,
        tone: "bad",
        termId: row.placement.term,
        courseId: row.course.id,
        text: `${row.course.name}은 4학년 1학기(${senior?.label ?? state.targets.seniorTerm})에만 연다.`,
      });
    }
    if (term.kind === "regular" && term.semester && !row.course.offered.includes(term.semester)) {
      const opened = row.course.offered.map((item) => `${item}학기`).join("·");
      warnings.push({
        id: `offer-${row.course.id}`,
        tone: "bad",
        termId: row.placement.term,
        courseId: row.course.id,
        text: `${row.course.name}은 ${opened} 개설이다. ${term.label}에 넣을 수 없다.`,
      });
    }
    if (row.course.springOnly && term.kind === "regular" && term.semester === 2) {
      warnings.push({
        id: `spring-${row.course.id}`,
        tone: "bad",
        termId: row.placement.term,
        courseId: row.course.id,
        text: `${row.course.name}은 1학기 개설로 반영돼 있다.`,
      });
    }
    if (term.kind === "season" && !(term.id === "26-w" && SNU_WINTER_IDS.has(row.course.id))) {
      warnings.push({
        id: `season-${row.course.id}`,
        tone: "info",
        termId: row.placement.term,
        courseId: row.course.id,
        text: `${row.course.name}을 계절학기에 넣었다. 그 계절에 실제로 열리는지 확인이 필요하다.`,
      });
    }
    for (const prereqId of row.course.prereqs) {
      const prereqCourse = byId.get(prereqId);
      const prereqName = prereqCourse?.name ?? prereqId;
      const prereqPlacement = placementByCourse.get(prereqId);
      const prereqIndex = prereqPlacement ? TERM_INDEX.get(prereqPlacement.term) : undefined;
      const here = TERM_INDEX.get(row.placement.term) ?? 0;
      if (!prereqPlacement || prereqIndex === undefined) {
        warnings.push({
          id: `pre-missing-${row.course.id}-${prereqId}`,
          tone: "bad",
          termId: row.placement.term,
          courseId: row.course.id,
          text: `${row.course.name}을 들으려면 ${prereqName}을 먼저 이수해야 한다. 선수 체인은 졸업 필수 목록이 아니라 수강 순서 조건이다.`,
        });
      } else if (prereqIndex >= here) {
        warnings.push({
          id: `pre-order-${row.course.id}-${prereqId}`,
          tone: "bad",
          termId: row.placement.term,
          courseId: row.course.id,
          text: `${row.course.name}을 들으려면 ${prereqName}을 이전 학기에 이수해야 한다. 선수 체인은 졸업 필수 목록이 아니라 수강 순서 조건이다.`,
        });
      } else if (prereqPlacement.grade === "F") {
        warnings.push({
          id: `pre-fail-${row.course.id}-${prereqId}`,
          tone: "bad",
          termId: row.placement.term,
          courseId: row.course.id,
          text: `${row.course.name}의 선수과목 ${prereqName}이 낙제다.`,
        });
      }
    }
  }

  const major100 = averageOf(rows, state.scales.to100, (course) => course.group === "edutech" || course.group === "english");
  const edutech100 = averageOf(rows, state.scales.to100, (course) => course.group === "edutech");
  const english100 = averageOf(rows, state.scales.to100, (course) => course.group === "english");
  const teaching100 = averageOf(rows, state.scales.to100, (course) => course.group === "teaching");
  const overall = averageOf(rows, state.scales.toGpa, () => true);
  const edutech = averageOf(rows, state.scales.toGpa, (course) => course.group === "edutech");
  const english = averageOf(rows, state.scales.toGpa, (course) => course.group === "english");
  const teaching = averageOf(rows, state.scales.toGpa, (course) => course.group === "teaching");

  return {
    metrics,
    warnings,
    gpa: {
      overall,
      edutech,
      english,
      teaching,
      major100,
      edutech100,
      english100,
      teaching100,
      majorOk: major100 ? major100.value >= state.targets.majorScore : null,
      teachingOk: teaching100 ? teaching100.value >= state.targets.teachingScore : null,
    },
    termCredits,
    extraCredit,
    totalThrough262,
    totalPlanned,
    nativeEnglishState,
    unmetPlan,
    unmetLife,
    simulation: simulatePlan(state, byId),
  };
}

export function englishScoreMet(state: AppState): boolean {
  const scores = state.englishScores;
  const hit = (value: string, min: number) => {
    const n = Number(value);
    return value.trim() !== "" && Number.isFinite(n) && n >= min;
  };
  return (
    hit(scores.toeic, state.targets.toeic) ||
    hit(scores.toefl, state.targets.toefl) ||
    hit(scores.ielts, state.targets.ielts) ||
    hit(scores.teps, state.targets.teps)
  );
}

export function termLimit(state: AppState, termId: TermId): number | null {
  const term = TERMS.find((item) => item.id === termId);
  if (!term) return null;
  if (term.kind !== "regular") return state.termCaps[termId] ?? null;
  const base = state.termCaps[termId] ?? state.targets.regularCreditCap;
  return state.extraCredit[termId] ? base + state.targets.extraCreditBonus : base;
}

function simulatePlan(state: AppState, byId: Map<string, Course>): Simulation {
  const steps: SimStep[] = [];
  let edu = 0;
  let eng = 0;
  let teach = 0;
  let total = state.targets.transferCredits;
  const seen = new Set<string>();
  let gradTerm: string | null = null;
  let eduTerm: string | null = null;
  let engTerm: string | null = null;
  let teachTerm: string | null = null;
  let licenseTerm: string | null = null;
  const engBasic = new Set<string>();
  const engPed = new Set<string>();

  for (const term of TERMS) {
    for (const placement of state.placements) {
      if (placement.term !== term.id || placement.grade === "F") continue;
      const course = byId.get(placement.courseId);
      if (!course || seen.has(course.id)) continue;
      seen.add(course.id);
      total += course.credits;
      if (course.group === "edutech") edu += course.credits;
      if (course.group === "english") eng += course.credits;
      if (course.group === "teaching") teach += course.credits;
      const tags = tagsOf(course, state);
      if (tags.includes("basic-eng")) engBasic.add(course.basicArea ?? course.id);
      if (tags.includes("subject-english")) engPed.add(course.id);
    }
    const eduOk = edu >= state.targets.edutechMajor;
    const engOk = eng >= state.targets.englishMajor;
    const teachOk = teach >= state.targets.teachingTotal;
    const totalOk = total >= state.targets.totalCredits;
    if (eduOk && !eduTerm) eduTerm = term.label;
    if (engOk && !engTerm) engTerm = term.label;
    if (teachOk && !teachTerm) teachTerm = term.label;
    if (engOk && engBasic.size >= state.targets.engBasicCourses && engPed.size >= state.targets.subjectEduCourses && teachOk && !licenseTerm) {
      licenseTerm = term.label;
    }
    if (totalOk && eduOk && engOk && !gradTerm) gradTerm = term.label;
    steps.push({
      termId: term.id,
      label: term.short,
      total,
      edu,
      eng,
      teach,
      totalOk,
      eduOk,
      engOk,
      teachOk,
    });
  }

  return { steps, gradTerm, eduTerm, engTerm, teachTerm, licenseTerm };
}

const REGULAR_TERMS = TERMS.filter((term) => term.kind === "regular");

export function checkExtraCredit(state: AppState, termId: TermId): ExtraCreditCheck {
  const index = REGULAR_TERMS.findIndex((term) => term.id === termId);
  const previous = index > 0 ? REGULAR_TERMS[index - 1].id : null;
  if (!previous) return { termId, previous: null, credits: 0, gpa: null, status: "na" };
  const byId = new Map(coursesIn(state).map((course) => [course.id, course]));
  const rows = state.placements.filter((item) => item.term === previous && item.grade !== "F");
  let credits = 0;
  let points = 0;
  let graded = 0;
  let missingGrade = false;
  for (const item of rows) {
    const course = byId.get(item.courseId);
    if (!course) continue;
    credits += course.credits;
    const score = item.grade ? state.scales.toGpa[item.grade] : undefined;
    if (score === undefined) missingGrade = true;
    else {
      points += score * course.credits;
      graded += course.credits;
    }
  }
  if (credits === 0 || missingGrade) {
    return { termId, previous, credits, gpa: graded ? points / graded : null, status: "unknown" };
  }
  const gpa = points / graded;
  return {
    termId,
    previous,
    credits,
    gpa,
    status:
      credits >= state.targets.extraCreditMinCredits && gpa >= state.targets.extraCreditGpa
        ? "eligible"
        : "ineligible",
  };
}

export function metricById(report: Report, id: string) {
  const found = report.metrics.find((item) => item.id === id);
  if (!found) throw new Error(`missing metric ${id}`);
  return found;
}
