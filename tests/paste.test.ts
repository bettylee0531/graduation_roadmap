import { describe, expect, it } from "vitest";
import { CATALOG } from "../src/data/catalog.ts";
import { parsePaste } from "../src/lib/paste.ts";

describe("성적 붙여넣기", () => {
  it("과목명과 성적을 목록에 맞춘다", () => {
    const result = parsePaste("교육공학 A\n영어교육학입문 3 B+\n미래사회와교육", CATALOG);
    expect(result.found.map((item) => item.course.name)).toEqual(["교육공학", "영어교육학입문", "미래사회와교육"]);
    expect(result.found[0]?.grade).toBe("A");
    expect(result.found[1]?.grade).toBe("B+");
    expect(result.missed).toEqual([]);
  });

  it("별칭으로도 찾는다", () => {
    const result = parsePaste("교육빅데이터분석 A0", CATALOG);
    expect(result.found[0]?.course.id).toBe("BHGA67442");
    expect(result.found[0]?.grade).toBe("A");
  });
});
