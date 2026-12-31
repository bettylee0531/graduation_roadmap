import { describe, expect, it } from "vitest";
import { defaultState } from "../src/data/content.ts";
import { normalize } from "../src/lib/storage.ts";

describe("저장된 기준", () => {
  it("예전 영어 기본이수 기본값만 7과목 21학점으로 올린다", () => {
    const saved = defaultState();
    saved.targets.engBasicCourses = 9;
    saved.targets.engBasicCredits = 27;
    saved.placements = saved.placements.map((item) =>
      item.courseId === "BHGA18033" ? { ...item, grade: "A+" } : item,
    );
    const next = normalize({
      ...saved,
      targets: { ...saved.targets, englishRequiredInside: 21, englishElective: 29 },
    });
    expect(next.targets.engBasicCourses).toBe(7);
    expect(next.targets.engBasicCredits).toBe(21);
    expect(next.placements.find((item) => item.courseId === "BHGA18033")?.grade).toBe("A+");
    expect(next.placements).toHaveLength(saved.placements.length);
    expect(next.plans[0].name).toBe("A안");
    expect("englishRequiredInside" in next.targets).toBe(false);
    expect("englishElective" in next.targets).toBe(false);
  });

  it("직접 고친 영어 기본이수 기준은 그대로 둔다", () => {
    const saved = defaultState();
    saved.targets.engBasicCourses = 8;
    saved.targets.engBasicCredits = 24;
    const next = normalize(saved);
    expect(next.targets.engBasicCourses).toBe(8);
    expect(next.targets.engBasicCredits).toBe(24);
  });
});
