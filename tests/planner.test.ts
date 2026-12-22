import { describe, expect, it } from "vitest";
import { CATALOG } from "../src/data/catalog.ts";
import { DEFAULT_PLACEMENTS, defaultState } from "../src/data/content.ts";
import { evaluate, filled, metricById } from "../src/lib/engine.ts";

const EDUTECH_REQUIRED = [
  "교육공학",
  "교수-학습이론",
  "원격교육론",
  "교수설계",
  "교육공학논리및논술",
  "교육빅데이터분석",
  "교육공학교재연구및지도법",
];

const ENGLISH_REQUIRED = [
  "영어작문",
  "영어학개론",
  "영문학개론",
  "영어교육론",
  "영미문화교육",
  "영어음성음운론",
  "영문법의이해와영어교육현장적용",
  "영어교재연구및지도법",
  "영어논리및논술",
];

describe("수강 계획 테두리", () => {
  it("교육공학 전필 7과목만 빨간 테두리 대상이다", () => {
    const required = CATALOG.filter((course) => course.group === "edutech" && course.division === "전필" && course.curriculum !== "2024");
    expect(required.map((course) => course.name).sort()).toEqual([...EDUTECH_REQUIRED].sort());
    expect(CATALOG.find((course) => course.name === "평생교육론")?.division).toBe("전선");
  });

  it("영어 테두리 과목은 기본이수·교과교육이고 영어교육학입문은 빠진다", () => {
    const planned = new Set(DEFAULT_PLACEMENTS.map((item) => item.courseId));
    for (const name of ENGLISH_REQUIRED) {
      const course = CATALOG.find((item) => item.name === name);
      expect(course).toBeTruthy();
      expect(planned.has(course!.id)).toBe(true);
      expect(course!.tags.includes("basic-eng") || course!.tags.includes("subject-english")).toBe(true);
    }
    expect(ENGLISH_REQUIRED).not.toContain("영어교육학입문");
  });

  it("교직 테두리 대상은 기본 계획의 교직 과목이다", () => {
    const teaching = DEFAULT_PLACEMENTS.filter((item) => CATALOG.find((course) => course.id === item.courseId)?.group === "teaching");
    expect(teaching.length).toBe(13);
  });

  it("요약 막대는 이수·수강·계획을 합친 엔진 숫자를 쓴다", () => {
    const state = defaultState();
    const report = evaluate(state);
    expect(filled(metricById(report, "edutech-required").credits!.bucket)).toBe(21);
    expect(filled(metricById(report, "edutech-elective").credits!.bucket)).toBe(30);
    expect(filled(metricById(report, "english").credits!.bucket)).toBe(30);
    expect(filled(metricById(report, "teaching-total").credits!.bucket)).toBe(22);
    expect(filled(metricById(report, "total").credits!.bucket)).toBe(179);
    expect(state.targets.transferCredits).toBe(76);
    const without = {
      ...state,
      placements: state.placements.filter((item) => item.courseId !== "BHFA32603"),
    };
    expect(filled(metricById(evaluate(without), "english").credits!.bucket)).toBe(27);
  });
});
