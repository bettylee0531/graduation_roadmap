import type { Course } from "../data/types.ts";

export interface PasteHit {
  course: Course;
  grade: string;
  line: string;
}

export interface PasteResult {
  found: PasteHit[];
  missed: string[];
}

export function norm(value: string) {
  return value.replace(/\s+/g, "").replace(/[·・]/g, "").toLowerCase();
}

export function findCourse(courses: Course[], name: string): Course | undefined {
  const n = norm(name);
  if (!n) return undefined;
  const exactName = courses.find((course) => norm(course.name) === n || norm(course.code) === n);
  if (exactName) return exactName;
  const exact = courses.find((course) => (course.aliases ?? []).some((alias) => norm(alias) === n));
  if (exact) return exact;
  if (n.length < 4) return undefined;
  return courses.find((course) => {
    const names = [course.name, ...(course.aliases ?? [])].map(norm);
    return names.some((item) => item.includes(n) || n.includes(item));
  });
}

export function parsePaste(text: string, courses: Course[]): PasteResult {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const found: PasteHit[] = [];
  const missed: string[] = [];
  const gradeRe = /(?:^|[\s,|/])(A\+|A0|A|B\+|B0|B|C\+|C0|C|D\+|D0|D|F|P|NP)(?=$|[\s,|/])/i;

  for (const line of lines) {
    const gradeMatch = line.match(gradeRe);
    const rawGrade = gradeMatch ? gradeMatch[1].toUpperCase() : "";
    const grade = rawGrade.replace("A0", "A").replace("B0", "B").replace("C0", "C").replace("D0", "D");
    let rest = gradeMatch ? line.replace(gradeMatch[0], " ") : line;
    rest = rest.replace(/[0-9]{4}-[12]/g, " ").replace(/학기/g, " ");
    const creditMatch = rest.match(/(?:^|\s)([1-6])(?:\.0)?(?:학점)?(?:\s|$)/);
    const name = rest
      .replace(creditMatch ? creditMatch[0] : "", " ")
      .replace(/[,\t|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const course = findCourse(courses, name);
    if (course) found.push({ course, grade: grade === "NP" ? "" : grade, line });
    else missed.push(line);
  }
  return { found, missed };
}
