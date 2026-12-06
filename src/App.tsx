import { useEffect, useMemo, useState } from "react";
import type { AppState } from "./data/types.ts";
import { evaluate } from "./lib/engine.ts";
import { loadState, normalize, saveState } from "./lib/storage.ts";
import { ChecklistView } from "./ui/ChecklistView.tsx";
import { DashboardView } from "./ui/DashboardView.tsx";
import { GradesView } from "./ui/GradesView.tsx";
import { PlannerView } from "./ui/PlannerView.tsx";
import { SettingsView } from "./ui/SettingsView.tsx";
import { SummaryView } from "./ui/SummaryView.tsx";

const tabs = [
  ["summary", "정리본"],
  ["dashboard", "졸업요건"],
  ["plan", "수강 계획"],
  ["check", "교직 체크"],
  ["grades", "성적"],
  ["settings", "설정"],
] as const;

type TabId = (typeof tabs)[number][0];

function tabFromHash(): TabId {
  const id = location.hash.replace("#", "");
  return tabs.some((item) => item[0] === id) ? (id as TabId) : "dashboard";
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState().state);
  const [notice, setNotice] = useState<string | null>(() => loadState().error);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const report = useMemo(() => evaluate(state), [state]);

  useEffect(() => saveState(state), [state]);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function download() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "yukyung-roadmap.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function upload(file: File) {
    file.text().then((text) => {
      try {
        setState(normalize(JSON.parse(text)));
        setNotice("가져왔습니다.");
      } catch {
        setNotice("JSON을 읽지 못했습니다.");
      }
    });
  }

  return (
    <div className="app-shell">
      <header className="app-header print-plain">
        <p className="text-sm text-[#d5e4db]">건국대학교 · 교육공학 · 영어교육 · 28-2 졸업</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">유경의 졸업 로드맵</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#d5e4db]">26-2까지 {report.totalThrough262}학점. 교직 22학점, 학기당 19학점.</p>
        <div className="no-print mt-4 flex flex-wrap gap-2">
          <button className="rounded-full bg-white px-3 py-1.5 text-sm text-pine" type="button" onClick={download}>보내기</button>
          <label className="rounded-full bg-white px-3 py-1.5 text-sm text-pine">
            가져오기
            <input className="sr-only" type="file" accept="application/json" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload(file); }} />
          </label>
          <button className="rounded-full border border-[#d5e4db] px-3 py-1.5 text-sm" type="button" onClick={() => window.print()}>인쇄</button>
        </div>
      </header>
      {notice ? <p className="no-print mt-3 rounded-xl bg-clay px-3 py-2 text-sm">{notice}</p> : null}
      <nav className="app-nav no-print mt-4 flex gap-2 overflow-x-auto">
        {tabs.map(([id, label]) => (
          <a
            key={id}
            className={tab === id ? "shrink-0 rounded-full bg-ink px-4 py-2 text-sm text-white" : "shrink-0 rounded-full bg-white px-4 py-2 text-sm"}
            href={`#${id}`}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
            {id === "plan" && report.warnings.some((item) => item.tone === "bad") ? " · 경고" : ""}
          </a>
        ))}
      </nav>
      <main className="mt-6">
        <section className={tab === "summary" ? "view" : "view is-hidden"}><SummaryView /></section>
        <section className={tab === "dashboard" ? "view" : "view is-hidden"}><DashboardView report={report} /></section>
        <section className={tab === "plan" ? "view" : "view is-hidden"}><PlannerView state={state} setState={setState} report={report} /></section>
        <section className={tab === "check" ? "view" : "view is-hidden"}><ChecklistView state={state} setState={setState} report={report} /></section>
        <section className={tab === "grades" ? "view" : "view is-hidden"}><GradesView state={state} setState={setState} report={report} /></section>
        <section className={tab === "settings" ? "view" : "view is-hidden"}><SettingsView state={state} setState={setState} /></section>
      </main>
    </div>
  );
}
