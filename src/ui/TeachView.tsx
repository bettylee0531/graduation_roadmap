import { CATALOG } from "../data/catalog.ts";
import type { AppState } from "../data/types.ts";
import { TERMS } from "../data/types.ts";
import type { Average, Report } from "../lib/engine.ts";
import { englishScoreMet, filled, metricById } from "../lib/engine.ts";
import { fmt, Kpi } from "./parts.tsx";

const groups = [
  { tag: "theory", title: "교직이론 6과목 12학점", skip: new Set(["BHAA09606"]) },
  { tag: "disposition", title: "교직소양 6학점", skip: new Set<string>() },
  { tag: "practice", title: "교육실습 영역 4학점", skip: new Set(["BHAA39611"]) },
];

function risk(label: string, score: Average | null, min: number) {
  if (!score) return <div className="alert">{label}: 성적이 없어 아직 판단하지 않습니다. 기준 {min}점.</div>;
  const gap = min - score.value;
  if (gap <= 0.05) return <div className="alert ok">{label} 환산 {score.value.toFixed(1)}점. 기준 {min}점 위입니다.</div>;
  return (
    <div className="alert bad">
      {label} 환산 {score.value.toFixed(1)}점. 기준 {min}점까지 {gap.toFixed(1)}점 부족합니다.
    </div>
  );
}

export function TeachView({
  state,
  setState,
  report,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  report: Report;
}) {
  const placed = new Map(state.placements.map((item) => [item.courseId, item]));
  const setNon = (patch: Partial<AppState["nonCredit"]>) =>
    setState((prev) => ({ ...prev, nonCredit: { ...prev.nonCredit, ...patch } }));
  const theory = metricById(report, "theory");
  const disposition = metricById(report, "disposition");
  const practice = metricById(report, "practice");
  const leftHours = Math.max(0, state.targets.serviceHours - state.nonCredit.serviceHours);

  function toggleCourse(courseId: string, on: boolean) {
    setState((prev) => {
      const existing = prev.placements.find((item) => item.courseId === courseId);
      if (on) {
        if (existing) return prev;
        return {
          ...prev,
          placements: [...prev.placements, { courseId, term: "28-2", status: "planned", grade: null }],
        };
      }
      if (existing?.status === "completed") return prev;
      return { ...prev, placements: prev.placements.filter((item) => item.courseId !== courseId) };
    });
  }

  return (
    <>
      <div className="kpis">
        <Kpi
          label="교직이론"
          value={fmt(filled(theory.credits!.bucket))}
          unit={`/ ${state.targets.theoryCredits}`}
          sub={`계획 포함 ${fmt(filled(theory.count!.bucket))}과목 · 목표 ${state.targets.theoryCourses}과목`}
        />
        <Kpi
          label="교직소양"
          value={fmt(filled(disposition.credits!.bucket))}
          unit={`/ ${state.targets.dispositionCredits}`}
          sub="특수·실무·학폭·디지털"
        />
        <Kpi
          label="교육실습 영역"
          value={fmt(filled(practice.credits!.bucket))}
          unit={`/ ${state.targets.practiceCredits}`}
          sub="실습 2 + 봉사 1 + 참관 1"
        />
        <Kpi
          label="교직 평균"
          value={report.gpa.teaching100 ? report.gpa.teaching100.value.toFixed(1) : "—"}
          sub={`기준 ${state.targets.teachingScore}점`}
        />
      </div>

      <div className="grid-2" style={{ marginTop: 12 }}>
        <div className="card">
          <h2 style={{ fontSize: 15 }}>교직 과목</h2>
          <p className="sub">체크는 계획 포함입니다. 교직 학점은 전공 학점에 들어가지 않습니다.</p>
          {groups.map((group) => (
            <div key={group.tag} style={{ marginTop: 12 }}>
              <b style={{ fontSize: 13 }}>{group.title}</b>
              {CATALOG.filter((course) => course.tags.includes(group.tag) && !group.skip.has(course.id)).map((course) => {
                const item = placed.get(course.id);
                const term = item ? TERMS.find((entry) => entry.id === item.term)?.label : null;
                return (
                  <label className="check" key={course.id}>
                    <input
                      type="checkbox"
                      checked={Boolean(item)}
                      onChange={(event) => toggleCourse(course.id, event.target.checked)}
                    />
                    <div>
                      <div className="t">
                        {course.name} <span className="pill muted">{course.credits}학점</span>
                      </div>
                      <div className="d">
                        {item ? `${term} · ${item.status === "completed" ? "이수" : item.status === "in_progress" ? "수강 중" : "계획"}` : "아직 없음"}
                        {course.satisfiesEdutech ? " · 교직 학점이면서 교육공학 요건도 충족" : ""}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          ))}
          <p className="note">
            교육방법및교육공학은 목록에 남아 있지만 이번 계획에는 없습니다. 들으면 교직 학점이고 전공 50에는 넣지 않습니다. 창의성과교육은 듣지 않습니다. 교육실습은 2028-1에만 열립니다.
            현장참관실습은 영어교육 자격에 필수입니다. 교육봉사1은 30시간이 필요합니다. 기본이수는 목록 9과목 가운데 7과목 21학점이 최소입니다.
          </p>
        </div>
        <div>
          <div className="card">
            <h2 style={{ fontSize: 15 }}>비학점 요건</h2>
            <NumCheck
              label="교직 적성·인성검사"
              value={state.nonCredit.personality}
              max={state.targets.personality}
              unit="회"
              onChange={(personality) => setNon({ personality })}
            />
            <NumCheck
              label="응급처치·심폐소생술"
              value={state.nonCredit.firstAid}
              max={state.targets.firstAid}
              unit="회"
              onChange={(firstAid) => setNon({ firstAid })}
            />
            <NumCheck
              label="성인지 교육"
              value={state.nonCredit.gender}
              max={state.targets.gender}
              unit="회"
              onChange={(gender) => setNon({ gender })}
            />
            <label className="field" style={{ marginTop: 10 }}>
              교육봉사 시간
              <input
                type="number"
                min={0}
                max={200}
                value={state.nonCredit.serviceHours}
                onChange={(event) => setNon({ serviceHours: Number(event.target.value) || 0 })}
              />
            </label>
            <p className="sub">
              {leftHours
                ? `30시간까지 ${leftHours}시간. 금요일 4시간씩이면 약 ${Math.ceil(leftHours / 4)}번 더 가면 됩니다.`
                : "30시간을 채웠습니다."}
            </p>
            <p className="note">2026-12-01 기준 봉사 20시간. 교육봉사1은 30시간이 필요합니다.</p>
          </div>
          <div className="card" style={{ marginTop: 12 }}>
            <h2 style={{ fontSize: 15 }}>평균이 위험하면</h2>
            {risk("교직", report.gpa.teaching100, state.targets.teachingScore)}
            {risk("교육공학 전공", report.gpa.edutech100, state.targets.majorScore)}
            {risk("영어교육 전공", report.gpa.english100, state.targets.majorScore)}
            <p className="note">이수 성적이 있는 과목만 계산합니다. 26-2와 겨울학기는 성적이 없어 아직 평균에 넣지 않습니다.</p>
          </div>
        </div>
      </div>

      <div className="section-h">
        <h2>중등 정교사 2급</h2>
        <p>표시과목마다 따로 셉니다. 자격증은 2개입니다.</p>
      </div>
      <div className="grid-2">
        <LicenseCard title="교육학 · 교육공학" basicId="basic-edu" pedId="subject-edutech" majorId="edutech" report={report} state={state} />
        <LicenseCard title="영어 · 영어교육" basicId="basic-eng" pedId="subject-english" majorId="english" report={report} state={state} />
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h2 style={{ fontSize: 15 }}>졸업 대체 · 공인어학</h2>
        <p className="sub">영어교육은 아래 중 하나. 기준은 설정에서 고칠 수 있습니다.</p>
        <div className="grid-3" style={{ marginTop: 8 }}>
          <ScoreField
            label={`TOEIC ${state.targets.toeic} 이상`}
            value={state.englishScores.toeic}
            min={state.targets.toeic}
            onChange={(toeic) => setState((prev) => ({ ...prev, englishScores: { ...prev.englishScores, toeic } }))}
          />
          <ScoreField
            label={`TOEFL iBT ${state.targets.toefl} 이상`}
            value={state.englishScores.toefl}
            min={state.targets.toefl}
            onChange={(toefl) => setState((prev) => ({ ...prev, englishScores: { ...prev.englishScores, toefl } }))}
          />
          <ScoreField
            label={`IELTS ${state.targets.ielts} 이상`}
            value={state.englishScores.ielts}
            min={state.targets.ielts}
            onChange={(ielts) => setState((prev) => ({ ...prev, englishScores: { ...prev.englishScores, ielts } }))}
          />
          <ScoreField
            label={`TEPS ${state.targets.teps} 이상`}
            value={state.englishScores.teps}
            min={state.targets.teps}
            onChange={(teps) => setState((prev) => ({ ...prev, englishScores: { ...prev.englishScores, teps } }))}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={state.nonCredit.capstone === "done"}
            onChange={() => setNon({ capstone: state.nonCredit.capstone === "done" ? "pending" : "done" })}
          />
          <div>
            <div className="t">교육공학 졸업작품 또는 실습·실기</div>
            <div className="d">나중에 구글 드라이브로 제출. 인턴십·등록 8회는 편입생이라 해당 없음.</div>
          </div>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={state.nonCredit.doubleMajor === "done"}
            onChange={() => setNon({ doubleMajor: state.nonCredit.doubleMajor === "done" ? "pending" : "done" })}
          />
          <div>
            <div className="t">교직다전공 신청</div>
            <div className="d">2027년 4월 신청 예정. 영어 전공 50학점과 전공 평균 75점이 필요하고, 교직 과목을 더 들을 필요는 없습니다.</div>
          </div>
        </label>
        <p className="note">
          영어 공인성적 {englishScoreMet(state) ? "기준을 채웠습니다." : "아직 입력 전이거나 기준에 못 미칩니다."} 원어강의는 영어교육
          26-2 영어작문, 교육공학 미래사회와교육입니다.
        </p>
      </div>
    </>
  );
}

function NumCheck({
  label,
  value,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const ok = value >= max;
  return (
    <label className="check">
      <div style={{ flex: 1 }}>
        <div className="t">
          {label} {ok ? <span className="pill ok">완료</span> : <span className="pill warn">{value}/{max}{unit}</span>}
        </div>
        <div className="d">
          <input
            className="small-input"
            type="number"
            min={0}
            max={max}
            value={value}
            onChange={(event) => onChange(Number(event.target.value) || 0)}
          />{" "}
          / {max}
          {unit}
        </div>
      </div>
    </label>
  );
}

function ScoreField({
  label,
  value,
  min,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  onChange: (value: string) => void;
}) {
  const n = Number(value);
  const filledScore = value.trim() !== "" && Number.isFinite(n);
  return (
    <label className="field">
      {label}{" "}
      {filledScore ? <span className={n >= min ? "pill ok" : "pill bad"}>{n >= min ? "충족" : "미달"}</span> : null}
      <input value={value} placeholder="점수" onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function LicenseCard({
  title,
  basicId,
  pedId,
  majorId,
  report,
  state,
}: {
  title: string;
  basicId: string;
  pedId: string;
  majorId: string;
  report: Report;
  state: AppState;
}) {
  const major = metricById(report, majorId);
  const basic = metricById(report, basicId);
  const ped = metricById(report, pedId);
  const placed = new Set(state.placements.map((item) => item.courseId));
  const tag = basicId === "basic-edu" ? "basic-edu" : "basic-eng";
  const pedTag = pedId === "subject-edutech" ? "subject-edutech" : "subject-english";
  return (
    <div className="card">
      <h2 style={{ fontSize: 15 }}>{title}</h2>
      <p className="sub">
        전공 {fmt(filled(major.credits!.bucket))} / {major.credits!.target}학점
      </p>
      <div style={{ marginTop: 8 }}>
        <b style={{ fontSize: 13 }}>
          기본이수 {fmt(filled(basic.count!.bucket))}영역 · {fmt(filled(basic.credits!.bucket))}학점
        </b>{" "}
        <span className={basic.met ? "pill ok" : "pill warn"}>
          {basic.count!.target}영역 {basic.credits!.target}학점
        </span>
      </div>
      {CATALOG.filter((course) => course.tags.includes(tag)).map((course) => (
        <div className="check" key={course.id}>
          <span className={placed.has(course.id) ? "pill ok" : "pill muted"}>{placed.has(course.id) ? "있음" : "없음"}</span>
          <div>
            <div className="t">{course.name}</div>
            <div className="d">
              {course.credits}학점 · {course.yearTerm}
            </div>
          </div>
        </div>
      ))}
      <div style={{ marginTop: 8 }}>
        <b style={{ fontSize: 13 }}>
          교과교육 {fmt(filled(ped.count!.bucket))}과목 · {fmt(filled(ped.credits!.bucket))}학점
        </b>{" "}
        <span className={ped.met ? "pill ok" : "pill warn"}>
          {ped.count!.target}과목 {ped.credits!.target}학점
        </span>
      </div>
      {CATALOG.filter((course) => course.tags.includes(pedTag)).map((course) => (
        <div className="check" key={course.id}>
          <span className={placed.has(course.id) ? "pill ok" : "pill muted"}>{placed.has(course.id) ? "있음" : "없음"}</span>
          <div>
            <div className="t">{course.name}</div>
            <div className="d">
              {course.credits}학점 · {course.yearTerm}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
