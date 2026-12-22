import { useMemo, useState } from "react";
import { GROUP_LABELS } from "../data/catalog.ts";
import { prereqChains } from "../data/content.ts";
import type { AppState, CourseGroup } from "../data/types.ts";
import { coursesIn, tagsOf } from "../lib/engine.ts";
import { groupClass, StatusPill } from "./parts.tsx";

export function CoursesView({ state }: { state: AppState }) {
  const courses = useMemo(() => coursesIn(state), [state]);
  const placed = useMemo(() => new Map(state.placements.map((item) => [item.courseId, item])), [state.placements]);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<"" | CourseGroup>("");
  const [semester, setSemester] = useState("");

  const rows = courses.filter((course) => {
    if (group && course.group !== group) return false;
    if (semester && !course.offered.includes(Number(semester) as 1 | 2)) return false;
    const text = `${course.name} ${course.code} ${(course.aliases ?? []).join(" ")}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  return (
    <>
      <div className="section-h">
        <h2>개설 과목</h2>
        <p>목록에 있는 과목만 자동 분류됩니다. 학수번호와 개설 학기는 본인 시트의 교육과정표를 따릅니다.</p>
      </div>
      <div className="filterbar no-print">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="과목명, 학수번호" />
        <select value={group} onChange={(event) => setGroup(event.target.value as "" | CourseGroup)}>
          <option value="">전체 학과</option>
          <option value="edutech">교육공학</option>
          <option value="english">영어교육</option>
          <option value="teaching">교직</option>
        </select>
        <select value={semester} onChange={(event) => setSemester(event.target.value)}>
          <option value="">전체 학기</option>
          <option value="1">1학기</option>
          <option value="2">2학기</option>
        </select>
      </div>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>학과</th>
              <th>교육과정</th>
              <th>학년-학기</th>
              <th>구분</th>
              <th>학수번호</th>
              <th>교과목</th>
              <th className="num">학점</th>
              <th>요건</th>
              <th>내 계획</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((course) => {
              const item = placed.get(course.id);
              const tags = tagsOf(course, state);
              return (
                <tr key={course.id}>
                  <td>
                    <span className={`pill ${groupClass(course.group)}`}>{GROUP_LABELS[course.group]}</span>
                  </td>
                  <td className="sub">{course.curriculum ?? "교직"}</td>
                  <td>{course.yearTerm}</td>
                  <td>{course.division}</td>
                  <td className="sub">{course.code}</td>
                  <td className="course-name">{course.name}</td>
                  <td className="num">{course.credits}</td>
                  <td className="sub">{tags.length ? tags.join(", ") : "—"}</td>
                  <td>{item ? <StatusPill status={item.status} /> : <span className="pill muted">없음</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <h2 style={{ fontSize: 15 }}>영어교육 선수 순서</h2>
        <p className="sub">이 과목들은 모두 필수가 아닙니다. 뒤 과목을 들을 때 앞 과목을 먼저 이수해야 하는 순서 조건입니다.</p>
        <div className="sim" style={{ marginTop: 8 }}>
          {[
            ["27-1", "영어교육론, 영어수업설계및실기1, 영미문화교육"],
            ["27-2", "영어교육방법론, 영어듣기말하기지도법, 영어수업설계및실기2"],
            ["28-1", "영어읽기쓰기지도법, 영어수업설계및실기3, 제2언어습득의이해와영어교육현장적용, 영어음성음운론"],
            ["28-2", "영어평가, 영어논리및논술, 영문법의이해와영어교육현장적용, 영어학이론과원리의현장적용"],
          ].map(([term, names]) => (
            <div className="step" key={term}>
              <b>{term}</b>
              <span>{names}</span>
            </div>
          ))}
        </div>
        <ul className="note">
          {prereqChains.map((chain) => (
            <li key={chain.join("-")}>{chain.join(" → ")}</li>
          ))}
        </ul>
      </div>
    </>
  );
}
