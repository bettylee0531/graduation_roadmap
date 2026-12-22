import { describe, expect, it } from "vitest";
import { confirmedDecisions, defaultState, openQuestions } from "../src/data/content.ts";
import { evaluate, filled, metricById } from "../src/lib/engine.ts";
import type { AppState } from "../src/data/types.ts";

function withMove(state: AppState, courseId: string, term: AppState["placements"][number]["term"]): AppState {
  return {
    ...state,
    placements: state.placements.map((item) => (item.courseId === courseId ? { ...item, term } : item)),
  };
}

describe("초기 계획", () => {
  const report = evaluate(defaultState());

  it("26-2까지 117학점이다", () => {
    expect(report.termCredits["26-1"]).toBe(19);
    expect(report.termCredits["26-2"]).toBe(22);
    expect(report.totalThrough262).toBe(117);
  });

  it("추가학점이 켜진 학기는 22까지 경고하지 않는다", () => {
    expect(report.termCredits["27-1"]).toBe(15);
    expect(report.termCredits["27-2"]).toBe(12);
    expect(report.termCredits["28-1"]).toBe(11);
    expect(report.termCredits["28-2"]).toBe(15);
    expect(report.termCredits["27-s"]).toBe(2);
    expect(report.termCredits["27-w"]).toBe(0);
    expect(report.termCredits["28-s"]).toBe(2);
    expect(report.termCredits["28-w"]).toBe(0);
    expect(defaultState().extraCredit).toMatchObject({ "27-2": true, "28-1": true, "28-2": true });
    expect(defaultState().extraCredit["27-1"]).toBeFalsy();
    const bad = report.warnings.filter((item) => item.tone === "bad");
    expect(bad).toEqual([]);
    expect(report.extraCredit.find((item) => item.termId === "26-2")?.status).toBe("eligible");
    expect(report.extraCredit.find((item) => item.termId === "26-2")?.gpa).toBeCloseTo(4, 5);
    expect(report.extraCredit.find((item) => item.termId === "27-1")?.status).toBe("unknown");
  });

  it("전공과 교직을 따로 센다", () => {
    expect(filled(metricById(report, "edutech").credits!.bucket)).toBe(51);
    expect(metricById(report, "edutech").met).toBe(true);
    expect(filled(metricById(report, "english").credits!.bucket)).toBe(30);
    expect(metricById(report, "english").met).toBe(false);
    expect(filled(metricById(report, "teaching-total").credits!.bucket)).toBe(22);
    expect(filled(metricById(report, "theory").credits!.bucket)).toBe(12);
    expect(filled(metricById(report, "disposition").credits!.bucket)).toBe(6);
    expect(filled(metricById(report, "practice").credits!.bucket)).toBe(4);
    expect(metricById(report, "edutech-required").met).toBe(true);
  });

  it("서울대 겨울 학점은 교직이고 전공에는 없다", () => {
    const basic = metricById(report, "basic-edu");
    expect(filled(basic.credits!.bucket)).toBe(22);
    expect(filled(basic.count!.bucket)).toBe(9);
    expect(basic.credits!.target).toBe(21);
    expect(basic.count!.target).toBe(7);
    expect(metricById(report, "teaching-total").credits!.bucket.planned).toBeGreaterThanOrEqual(5);
    expect(defaultState().placements.some((item) => item.courseId === "BHAA09561")).toBe(false);
  });

  it("영어 기본이수와 교과교육, 원어 상태를 구분한다", () => {
    expect(filled(metricById(report, "basic-eng").count!.bucket)).toBe(7);
    expect(filled(metricById(report, "basic-eng").credits!.bucket)).toBe(21);
    expect(metricById(report, "basic-eng").count!.target).toBe(7);
    expect(metricById(report, "basic-eng").credits!.target).toBe(21);
    expect(metricById(report, "basic-eng").met).toBe(true);
    expect(filled(metricById(report, "subject-english").credits!.bucket)).toBe(9);
    expect(metricById(report, "subject-english").met).toBe(true);
    expect(metricById(report, "subject-edutech").met).toBe(true);
    expect(report.metrics.some((item) => item.id === "english-required" || item.id === "english-elective")).toBe(false);
    expect(metricById(report, "edutech-elective").met).toBe(true);
    expect(report.nativeEnglishState).toBe("in_progress");
    expect(metricById(report, "native-edutech").met).toBe(true);
    expect(metricById(report, "english-score").met).toBe(false);
    expect(defaultState().nonCredit).toMatchObject({ personality: 1, firstAid: 0, gender: 1, serviceHours: 20 });
  });

  it("성적 평균이 기준을 넘는다", () => {
    expect(report.gpa.overall?.value).toBeCloseTo(4, 5);
    expect(report.gpa.major100?.value).toBeCloseTo(90, 5);
    expect(report.gpa.teaching100?.value).toBeCloseTo(90, 5);
    expect(report.gpa.majorOk).toBe(true);
    expect(report.gpa.teachingOk).toBe(true);
  });
});

describe("경고", () => {
  it("같은 학기의 선수는 인정하지 않는다", () => {
    const state = defaultState();
    state.placements = [...state.placements, { courseId: "BHFA04266", term: "27-1", status: "planned", grade: null }];
    const report = evaluate(state);
    expect(report.warnings.some((item) => item.courseId === "BHFA04266" && item.text.includes("영어교육론"))).toBe(true);
    expect(report.warnings.some((item) => item.text.includes("순서 조건"))).toBe(true);
  });

  it("개설되지 않는 학기면 경고한다", () => {
    const report = evaluate(withMove(defaultState(), "BHGA48035", "27-1"));
    expect(report.warnings.some((item) => item.id === "offer-BHGA48035")).toBe(true);
  });

  it("교육실습을 4학년 1학기가 아닌 곳에 두면 경고한다", () => {
    const report = evaluate(withMove(defaultState(), "BHAA09565", "27-2"));
    expect(report.warnings.some((item) => item.id === "senior-BHAA09565")).toBe(true);
    expect(report.warnings.some((item) => item.id === "offer-BHAA09565" || item.id === "spring-BHAA09565")).toBe(true);
  });

  it("낙제한 과목은 학점에서 빠진다", () => {
    const state = defaultState();
    state.placements = state.placements.map((item) =>
      item.courseId === "BHGA18033" ? { ...item, grade: "F" } : item,
    );
    const report = evaluate(state);
    expect(report.totalThrough262).toBe(114);
    expect(filled(metricById(report, "edutech").credits!.bucket)).toBe(48);
  });
});

describe("정리본", () => {
  it("확인된 결정을 확인할 목록에서 뺐다", () => {
    const openText = openQuestions.map((item) => `${item.title} ${item.body}`).join("\n");
    const done = confirmedDecisions.map((item) => `${item.title} ${item.body}`).join("\n");
    expect(openText).not.toContain("원어강의 과목");
    expect(openText).not.toContain("적인성검사와 응급처치");
    expect(openText).not.toContain("편입 인정 76학점");
    expect(openText).not.toContain("전필 21학점");
    expect(done).toContain("전공이 없다");
    expect(done).toContain("전필·전선으로 나누지 않는다");
    expect(done).not.toContain("영어교육 전필");
    expect(done).toContain("면제");
    expect(done).toContain("22학점");
    expect(done).toContain("영어작문");
    expect(done).toContain("졸업작품");
    expect(done).toContain("20시간");
    expect(done).toContain("이번 권장 계획에는 넣지 않았고");
  });
});
