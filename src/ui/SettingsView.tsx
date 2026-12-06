import { useState } from "react";
import { defaultState } from "../data/content.ts";
import type { AppState, RequirementTargets, TermId } from "../data/types.ts";
import { TERMS } from "../data/types.ts";
import { Field } from "./parts.tsx";

const numberFields: Array<{ key: keyof RequirementTargets; label: string }> = [
  { key: "totalCredits", label: "총학점" },
  { key: "transferCredits", label: "편입 인정학점" },
  { key: "edutechMajor", label: "교육공학 졸업전공" },
  { key: "edutechRequiredCourses", label: "교육공학 전필 과목 수" },
  { key: "englishMajor", label: "영어교육 다전공 (교원자격 50)" },
  { key: "eduBasicCourses", label: "교육학 기본이수 과목" },
  { key: "eduBasicCredits", label: "교육학 기본이수 학점" },
  { key: "engBasicCourses", label: "영어 기본이수 과목" },
  { key: "engBasicCredits", label: "영어 기본이수 학점" },
  { key: "subjectEduCourses", label: "교과교육 과목 수" },
  { key: "subjectEduCredits", label: "교과교육 학점" },
  { key: "theoryCredits", label: "교직이론 학점" },
  { key: "theoryCourses", label: "교직이론 과목 수" },
  { key: "dispositionCredits", label: "교직소양 학점" },
  { key: "practiceCredits", label: "교육실습 학점" },
  { key: "teachingTotal", label: "교직 합계" },
  { key: "nativeEnglish", label: "영어 원어 과목 수" },
  { key: "nativeEdutech", label: "교육공학 원어 과목 수 (0이면 면제)" },
  { key: "majorScore", label: "전공 평균 기준" },
  { key: "teachingScore", label: "교직 평균 기준" },
  { key: "regularCreditCap", label: "정규학기 학점 상한" },
  { key: "serviceHours", label: "교육봉사 시간" },
  { key: "personality", label: "적인성 횟수" },
  { key: "firstAid", label: "응급처치 횟수" },
  { key: "gender", label: "성인지 횟수" },
];

export function SettingsView({
  state,
  setState,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <div className="max-w-3xl">
      <p className="text-sm leading-6 text-stone-600">요건 숫자를 바꾸면 막대와 경고가 바로 따라간다. 처음 값으로 되돌리면 수강 계획과 성적 환산도 함께 돌아간다.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {numberFields.map((field) => (
          <Field
            key={field.key}
            label={field.label}
            value={state.targets[field.key] as number}
            onChange={(value) => setState((prev) => ({ ...prev, targets: { ...prev.targets, [field.key]: value } }))}
          />
        ))}
        <label className="block">
          <span className="mb-1 block text-sm text-stone-600">교육실습을 듣는 학기</span>
          <select
            className="w-full rounded-lg border border-line bg-white px-3 py-2"
            value={state.targets.seniorTerm}
            onChange={(event) => setState((prev) => ({ ...prev, targets: { ...prev.targets, seniorTerm: event.target.value as TermId } }))}
          >
            {TERMS.map((term) => <option key={term.id} value={term.id}>{term.label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-6">
        {armed ? (
          <div className="flex gap-2">
            <button className="rounded-full bg-[#8d3b32] px-4 py-2 text-sm text-white" type="button" onClick={() => { setState(defaultState()); setArmed(false); }}>처음 값으로 되돌리기</button>
            <button className="rounded-full border border-line px-4 py-2 text-sm" type="button" onClick={() => setArmed(false)}>취소</button>
          </div>
        ) : (
          <button className="rounded-full border border-line px-4 py-2 text-sm" type="button" onClick={() => setArmed(true)}>초기화</button>
        )}
      </div>
    </div>
  );
}
