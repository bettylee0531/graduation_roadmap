import { useEffect, useMemo, useState } from "react";
import type { AppState } from "./data/types.ts";
import { evaluate, filled, metricById } from "./lib/engine.ts";
import { mockModeFromSearch, seedMockLocalState } from "./lib/mockBackend.ts";
import { reconcilePlans, selectedPlan } from "./lib/plans.ts";
import { loadState, saveState } from "./lib/storage.ts";
import { useCloudSync } from "./lib/useCloudSync.ts";
import { fmt } from "./ui/parts.tsx";
import { AuthControls } from "./ui/AuthControls.tsx";
import { CoursesView } from "./ui/CoursesView.tsx";
import { DashboardView } from "./ui/DashboardView.tsx";
import { PlannerView } from "./ui/PlannerView.tsx";
import { SettingsView } from "./ui/SettingsView.tsx";
import { SyncConflictModal } from "./ui/SyncConflictModal.tsx";
import { TeachView } from "./ui/TeachView.tsx";

const tabs = [
  ["dash", "대시보드"],
  ["plan", "수강 계획"],
  ["teach", "교직·자격"],
  ["courses", "과목"],
  ["settings", "설정"],
] as const;

type TabId = (typeof tabs)[number][0];

function tabFromHash(): TabId {
  const id = location.hash.replace("#", "");
  return tabs.some((item) => item[0] === id) ? (id as TabId) : "dash";
}

function bootState() {
  const mockMode = mockModeFromSearch(location.search);
  if (mockMode) seedMockLocalState(mockMode);
  return loadState();
}

export default function App() {
  const [boot] = useState(() => bootState());
  const [state, setState] = useState<AppState>(boot.state);
  const [notice] = useState<string | null>(boot.error);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [toast, setToast] = useState<string | null>(null);
  const report = useMemo(() => evaluate(state), [state]);
  const setAppState = (value: AppState | ((prev: AppState) => AppState)) => {
    setState((prev) => reconcilePlans(typeof value === "function" ? value(prev) : value));
  };
  const sync = useCloudSync({ state, setState: setAppState, onToast: setToast });

  useEffect(() => saveState(state), [state]);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function show(next: TabId) {
    setTab(next);
    location.hash = next;
  }

  return (
    <div className="app">
      <header className="top">
        <div className="top-inner">
          <div className="brand-row">
            <div className="brand">
              <h1>유경의 졸업 로드맵</h1>
              <p>건국대 교육공학 주전공 · 영어교육 다전공 · 교직 · 2029년 2월 졸업 예정</p>
            </div>
            <AuthControls
              snapshot={sync.snapshot}
              onSignIn={() => void sync.signIn()}
              onSignOut={() => void sync.signOut()}
              onRetry={() => void sync.retry()}
            />
          </div>
          <nav className="tabs" role="tablist">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                className="tab"
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => show(id)}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
        <CreditSummary state={state} report={report} />
      </header>
      <main className="wrap">
        {notice ? <p className="alert notice no-print">{notice}</p> : null}
        <section className={tab === "dash" ? "view on" : "view"} id="view-dash">
          <DashboardView state={state} setState={setAppState} report={report} onToast={setToast} />
        </section>
        <section className={tab === "plan" ? "view on" : "view"} id="view-plan">
          <PlannerView state={state} setState={setAppState} report={report} />
        </section>
        <section className={tab === "teach" ? "view on" : "view"} id="view-teach">
          <TeachView state={state} setState={setAppState} report={report} />
        </section>
        <section className={tab === "courses" ? "view on" : "view"} id="view-courses">
          <CoursesView state={state} />
        </section>
        <section className={tab === "settings" ? "view on" : "view"} id="view-settings">
          <SettingsView
            state={state}
            setState={setAppState}
            onToast={setToast}
            sync={sync.snapshot}
            onSignIn={() => void sync.signIn()}
            onSignOut={() => void sync.signOut()}
            onSyncNow={() => void sync.syncNow()}
            onRetry={() => void sync.retry()}
          />
        </section>
      </main>
      {sync.snapshot.conflict ? (
        <SyncConflictModal conflict={sync.snapshot.conflict} onChoose={(choice) => void sync.resolveConflict(choice)} />
      ) : null}
      <div className={toast ? "toast show" : "toast"}>{toast}</div>
    </div>
  );
}

function CreditSummary({ state, report }: { state: AppState; report: ReturnType<typeof evaluate> }) {
  const required = metricById(report, "edutech-required");
  const elective = metricById(report, "edutech-elective");
  const english = metricById(report, "english");
  const teaching = metricById(report, "teaching-total");
  const total = metricById(report, "total");
  return (
    <div className="credit-bar" aria-label="현재 계획 학점">
      <span>{selectedPlan(state).name}</span>
      <span className="edu">교육공학 전필 {fmt(filled(required.credits!.bucket))}/{fmt(required.credits!.target)}</span>
      <span className="edu">교육공학 전선 {fmt(filled(elective.credits!.bucket))}/{fmt(state.targets.edutechElective)}</span>
      <span className="eng">영어교육 {fmt(filled(english.credits!.bucket))}/{fmt(state.targets.englishMajor)}</span>
      <span className="teach">교직 {fmt(filled(teaching.credits!.bucket))}/{fmt(state.targets.teachingTotal)}</span>
      <span>전체 {fmt(filled(total.credits!.bucket))}/{fmt(state.targets.totalCredits)}</span>
    </div>
  );
}
