import { useState } from "react";
import { defaultState } from "../data/content.ts";
import type { AppState, RequirementTargets, TermId } from "../data/types.ts";
import { GRADE_LETTERS, TERMS } from "../data/types.ts";
import type { SyncSnapshot } from "../lib/cloudSync.ts";
import { normalize } from "../lib/storage.ts";
import { Field } from "./parts.tsx";
import { SyncSettings } from "./SyncSettings.tsx";

const numberFields: Array<{ key: keyof RequirementTargets; label: string; step?: number }> = [
  { key: "totalCredits", label: "졸업 총학점" },
  { key: "transferCredits", label: "편입 인정학점" },
  { key: "edutechMajor", label: "교육공학 전공" },
  { key: "edutechRequiredCourses", label: "교육공학 전필 과목 수" },
  { key: "edutechElective", label: "교육공학 전선" },
  { key: "englishMajor", label: "영어교육 다전공" },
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
  { key: "nativeEdutech", label: "교육공학 원어 과목 수" },
  { key: "majorScore", label: "전공 평균 기준" },
  { key: "teachingScore", label: "교직 평균 기준" },
  { key: "regularCreditCap", label: "정규학기 학점 상한" },
  { key: "extraCreditBonus", label: "추가학점" },
  { key: "extraCreditGpa", label: "추가학점 평점", step: 0.1 },
  { key: "extraCreditMinCredits", label: "추가학점 직전 학점" },
  { key: "serviceHours", label: "교육봉사 시간" },
  { key: "personality", label: "적인성 횟수" },
  { key: "firstAid", label: "응급처치 횟수" },
  { key: "gender", label: "성인지 횟수" },
  { key: "toeic", label: "TOEIC 기준" },
  { key: "toefl", label: "TOEFL 기준" },
  { key: "ielts", label: "IELTS 기준", step: 0.5 },
  { key: "teps", label: "TEPS 기준" },
];

export function SettingsView({
  state,
  setState,
  onToast,
  sync,
  onSignIn,
  onSignOut,
  onSyncNow,
  onRetry,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  onToast: (message: string) => void;
  sync: SyncSnapshot;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onRetry: () => void;
}) {
  const [armed, setArmed] = useState(false);

  function download() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "yukyung-roadmap-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function upload(file: File) {
    file.text().then((text) => {
      try {
        setState(normalize(JSON.parse(text)));
        onToast("백업을 불러왔습니다.");
      } catch {
        onToast("JSON 파일을 읽지 못했습니다.");
      }
    });
  }

  function setScale(kind: "to100" | "toGpa", grade: string, value: number) {
    setState((prev) => ({ ...prev, scales: { ...prev.scales, [kind]: { ...prev.scales[kind], [grade]: value } } }));
  }

  return (
    <>
      <SyncSettings
        snapshot={sync}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
        onSyncNow={onSyncNow}
        onRetry={onRetry}
      />

      <div className="section-h">
        <h2>편입 인정 학점</h2>
        <p>총학점에만 반영됩니다. 전공·교직에는 더하지 않습니다.</p>
      </div>
      <div className="card">
        <Field
          label="편입 인정학점"
          value={state.targets.transferCredits}
          onChange={(transferCredits) => setState((prev) => ({ ...prev, targets: { ...prev.targets, transferCredits } }))}
        />
        <p className="note">2026 편입생, 24학번 기준. 인정 76학점에는 교육공학·영어교육 전공 학점이 없습니다.</p>
      </div>

      <div className="section-h">
        <h2>졸업·자격 기준</h2>
        <p>숫자를 바꾸면 대시보드와 경고가 바로 따라갑니다.</p>
      </div>
      <div className="card">
        <div className="grid-3">
          {numberFields.map((field) => (
            <Field
              key={field.key}
              label={field.label}
              step={field.step}
              value={state.targets[field.key] as number}
              onChange={(value) => setState((prev) => ({ ...prev, targets: { ...prev.targets, [field.key]: value } }))}
            />
          ))}
          <label className="field">
            교육실습을 듣는 학기
            <select
              value={state.targets.seniorTerm}
              onChange={(event) =>
                setState((prev) => ({ ...prev, targets: { ...prev.targets, seniorTerm: event.target.value as TermId } }))
              }
            >
              {TERMS.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="section-h">
        <h2>성적 환산표</h2>
        <p>공식 100점 환산표는 확인하지 못해 가정값입니다.</p>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>성적</th>
              <th>100점</th>
              <th>평점</th>
            </tr>
          </thead>
          <tbody>
            {GRADE_LETTERS.filter((grade) => grade !== "P").map((grade) => (
              <tr key={grade}>
                <td>{grade}</td>
                <td>
                  <input
                    className="small-input"
                    type="number"
                    value={state.scales.to100[grade] ?? 0}
                    onChange={(event) => setScale("to100", grade, Number(event.target.value))}
                  />
                </td>
                <td>
                  <input
                    className="small-input"
                    type="number"
                    step="0.1"
                    value={state.scales.toGpa[grade] ?? 0}
                    onChange={(event) => setScale("toGpa", grade, Number(event.target.value))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-h">
        <h2>데이터</h2>
      </div>
      <div className="card">
        <div className="row">
          <button className="btn" type="button" onClick={download}>
            백업 받기
          </button>
          <label className="btn">
            백업 불러오기
            <input
              className="hidden"
              type="file"
              accept="application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload(file);
              }}
            />
          </label>
          {armed ? (
            <>
              <button
                className="btn danger"
                type="button"
                onClick={() => {
                  setState(defaultState());
                  setArmed(false);
                  onToast("처음 값으로 되돌렸습니다.");
                }}
              >
                처음 값으로 되돌리기
              </button>
              <button className="btn" type="button" onClick={() => setArmed(false)}>
                취소
              </button>
            </>
          ) : (
            <button className="btn danger" type="button" onClick={() => setArmed(true)}>
              처음 값으로
            </button>
          )}
        </div>
        <p className="note">
          로그인하지 않으면 수정은 이 브라우저에만 저장됩니다. 구글 계정으로 로그인하면 다른 기기와 같은 기록을 맞출 수 있습니다.
          과목표의 학수번호·학점·개설 학기는 본인 시트 기준이며, 첨부 HTML의 일부 학점·학기 표기와 다른 항목은 시트 값을 유지했습니다.
        </p>
      </div>
    </>
  );
}
