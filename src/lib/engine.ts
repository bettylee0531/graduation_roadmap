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

export interface Report {
  metrics: Metric[];
  warnings: Warning[];
  gpa: {
    overall: Average | null;
    major100: Average | null;
    teaching100: Average | null;
    majorOk: boolean | null;
    teachingOk: boolean | null;
  };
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
  for (const row of earning) {
    if (row.course.group === "edutech") {
      add(edutechCredits, row.placement.status, row.course.credits);
      if (row.course.division === "전필") add(requiredCourses, row.placement.status, 1);
    } else if (row.course.group === "english") {
      add(englishCredits, row.placement.status, row.course.credits);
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
      note: "편입 인정학점과 수업 학점. 같은 과목은 한 번만 센다.",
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
      count: { bucket: requiredCourses, target: state.targets.edutechRequiredCourses, unit: "과목" },
      met: false,
    },
    {
      id: "english",
      label: "영어교육 다전공",
      note: "교원자격 전공 50학점. 기본이수 7과목·21학점과 교과교육 3과목·8학점이 이 50에 들어간다. 교육공학 학점이 아니다.",
      credits: { bucket: englishCredits, target: state.targets.englishMajor },
      met: false,
    },
    {
      id: "basic-edu",
      label: "교육학 기본이수",
      note: "영역은 중복 없이 세고, 학점은 태그된 과목을 더한다. 교직 과목이어도 영역 학점에는 들어가며 전공 50에는 들어가지 않는다.",
      credits: { bucket: basicEdu.credits, target: state.targets.eduBasicCredits },
      count: { bucket: basicEdu.courses, target: state.targets.eduBasicCourses, unit: "영역" },
      met: false,
    },
    {
      id: "basic-eng",
      label: "영어 기본이수",
      note: "영어교육 다전공 교원자격. 7과목, 21학점. 독해 1·2는 한 영역이다.",
      credits: { bucket: basicEng.credits, target: state.targets.engBasicCredits },
      count: { bucket: basicEng.courses, target: state.targets.engBasicCourses, unit: "영역" },
      met: false,
    },
    {
      id: "subject-edutech",
      label: "교육학 교과교육",
      note: "3과목, 8학점. 논리및논술와 교재연구및지도법만 대응돼 있고 교육론 과목명은 미확인.",
      credits: { bucket: subjectEdu.credits, target: state.targets.subjectEduCredits },
      count: { bucket: subjectEdu.courses, target: state.targets.subjectEduCourses, unit: "과목" },
      met: false,
    },
    {
      id: "subject-english",
      label: "영어 교과교육",
      note: "영어교육 다전공. 3과목, 8학점. 교육과정표의 세 과목은 각 3학점이다.",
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
      note: "세칙 제2조의2 제1항으로 면제. 미래사회와교육은 27-1 자발 원어강의다.",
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
  ];

  for (const item of metrics) item.met = metricMet(item);

  const nativeEnglishState = nativeState(rows, "native-english");
  const planIds = new Set(["total", "edutech", "edutech-required", "english", "basic-edu", "basic-eng", "subject-edutech", "subject-english", "theory", "disposition", "practice", "teaching-total", "native-english", "native-edutech"]);
  const lifeIds = new Set(["personality", "first-aid", "gender", "service-hours", "capstone", "double-major"]);
  const unmetPlan = metrics.filter((item) => planIds.has(item.id) && !item.met).map((item) => item.label);
  const unmetLife = metrics.filter((item) => lifeIds.has(item.id) && !item.met).map((item) => item.label);

  const extraCredit = TERMS.filter((term) => term.kind === "regular").map((term) =>
    checkExtraCredit(state, term.id),
  );
  const extraByTerm = new Map(extraCredit.map((item) => [item.termId, item]));
  const warnings: Warning[] = [];
  for (const term of TERMS) {
    if (term.kind !== "regular") continue;
    const base = state.targets.regularCreditCap;
    const raised = Boolean(state.extraCredit[term.id]);
    const limit = raised ? base + 3 : base;
    const credits = termCredits[term.id];
    if (credits > limit) {
      warnings.push({
        id: `cap-${term.id}`,
        tone: "bad",
        termId: term.id,
        text: raised
          ? `${term.label}이 ${credits}학점이다. 추가학점을 켜도 ${limit}학점까지다.`
          : `${term.label}이 ${credits}학점이다. 기본 상한은 ${base}학점이고, 추가학점을 켜면 ${base + 3}학점까지다.`,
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
          text: `${row.course.name}의 선수과목 ${prereqName}이 앞에 없다. 선수는 모두 필요하다.`,
        });
      } else if (prereqIndex >= here) {
        warnings.push({
          id: `pre-order-${row.course.id}-${prereqId}`,
          tone: "bad",
          termId: row.placement.term,
          courseId: row.course.id,
          text: `${row.course.name}의 선수과목 ${prereqName}이 같은 학기이거나 더 늦다.`,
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

  const major100 = averageOf(rows, state.scales.to100, (course) => course.group !== "teaching");
  const teaching100 = averageOf(rows, state.scales.to100, (course) => course.group === "teaching");
  const overall = averageOf(rows, state.scales.toGpa, () => true);

  return {
    metrics,
    warnings,
    gpa: {
      overall,
      major100,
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
  };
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
    status: credits >= 15 && gpa >= 3.7 ? "eligible" : "ineligible",
  };
}

export function metricById(report: Report, id: string) {
  const found = report.metrics.find((item) => item.id === id);
  if (!found) throw new Error(`missing metric ${id}`);
  return found;
}
