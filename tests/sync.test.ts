import { describe, expect, it } from "vitest";
import { defaultState } from "../src/data/content.ts";
import {
  buildCloudDoc,
  decideFirstSync,
  isEchoSnapshot,
  parseCloudDoc,
  retryDelayMs,
  shouldApplyRemote,
  shouldIgnoreAuthRefresh,
  shouldRetryConnectOnResume,
  statesEqual,
  stripUndefined,
  summarizeState,
} from "../src/lib/syncHelpers.ts";

describe("동기화 도우미", () => {
  it("저장하기 전에 undefined 값을 뺀다", () => {
    const cleaned = stripUndefined({
      state: {
        note: undefined,
        tags: ["a", undefined, "b"],
        nested: { keep: 1, drop: undefined },
      },
      updatedAt: 10,
    });
    expect(cleaned).toEqual({
      state: {
        tags: ["a", null, "b"],
        nested: { keep: 1 },
      },
      updatedAt: 10,
    });
    expect(JSON.stringify(cleaned).includes("undefined")).toBe(false);
  });

  it("계정 기록이 없으면 이 기기 기록을 올린다", () => {
    expect(decideFirstSync(defaultState(), null)).toBe("upload");
  });

  it("계정 기록과 같거나 처음 계획이면 계정 기록을 불러온다", () => {
    const local = defaultState();
    const cloud = defaultState();
    expect(decideFirstSync(local, cloud)).toBe("load");

    const editedCloud = defaultState();
    editedCloud.placements = editedCloud.placements.map((item, index) =>
      index === 0 ? { ...item, grade: "A+" } : item,
    );
    expect(decideFirstSync(defaultState(), editedCloud)).toBe("load");
  });

  it("둘 다 고쳐져 있고 내용이 다르면 고르게 한다", () => {
    const local = defaultState();
    local.placements = local.placements.map((item, index) => (index === 0 ? { ...item, grade: "A+" } : item));
    const cloud = defaultState();
    cloud.englishScores = { ...cloud.englishScores, toeic: "900" };
    expect(decideFirstSync(local, cloud)).toBe("conflict");
  });

  it("잠깐 쓰는 값은 빼고 기록 내용만 비교한다", () => {
    const a = defaultState();
    const b = defaultState();
    expect(statesEqual(a, b)).toBe(true);
    const docA = buildCloudDoc(a, 100);
    const docB = buildCloudDoc(b, 999);
    expect(docA.schemaVersion).toBe(2);
    expect(statesEqual(docA.state, docB.state)).toBe(true);
    b.nonCredit.serviceHours = 28;
    expect(statesEqual(a, b)).toBe(false);
  });

  it("요약에는 배치 과목 수와 성적 입력 수를 담는다", () => {
    const state = defaultState();
    const summary = summarizeState(state, 123);
    expect(summary.placedCount).toBe(state.placements.length);
    expect(summary.gradeCount).toBe(state.placements.filter((item) => item.grade).length);
    expect(summary.planCount).toBe(1);
    expect(summary.savedAt).toBe(123);
  });

  it("계정 문서를 읽을 때 계획 형식으로 맞춘다", () => {
    const doc = parseCloudDoc({
      state: defaultState(),
      updatedAt: 50,
      schemaVersion: 1,
    });
    expect(doc?.updatedAt).toBe(50);
    expect(doc?.state.placements.length).toBe(defaultState().placements.length);
    expect(doc?.state.plans[0].name).toBe("A안");
    expect(doc?.schemaVersion).toBe(1);
  });

  it("방금 올린 기록이 다시 오면 화면을 흔들지 않는다", () => {
    const local = defaultState();
    const written = buildCloudDoc(local, 200);
    expect(
      isEchoSnapshot({
        hasPendingWrites: false,
        remote: written,
        lastWritten: written,
        local,
      }),
    ).toBe(true);
    expect(
      shouldApplyRemote({
        remote: written,
        lastWritten: written,
        lastAppliedUpdatedAt: 200,
        local,
        hasPendingWrites: true,
        localDirty: false,
      }),
    ).toBe(false);
  });

  it("같은 계정의 토큰 갱신은 다시 연결하지 않는다", () => {
    expect(
      shouldIgnoreAuthRefresh({
        nextUid: "abc",
        activeUid: "abc",
        connecting: false,
        connected: true,
      }),
    ).toBe(true);
    expect(
      shouldIgnoreAuthRefresh({
        nextUid: "abc",
        activeUid: "abc",
        connecting: true,
        connected: false,
      }),
    ).toBe(true);
    expect(
      shouldIgnoreAuthRefresh({
        nextUid: "other",
        activeUid: "abc",
        connecting: false,
        connected: true,
      }),
    ).toBe(false);
  });

  it("다시 연결은 로그인되어 있고 끊겨 있으며 시도 중이 아닐 때만 한다", () => {
    expect(shouldRetryConnectOnResume({ signedIn: true, connected: false, connecting: false })).toBe(true);
    expect(shouldRetryConnectOnResume({ signedIn: true, connected: true, connecting: false })).toBe(false);
    expect(shouldRetryConnectOnResume({ signedIn: true, connected: false, connecting: true })).toBe(false);
    expect(shouldRetryConnectOnResume({ signedIn: false, connected: false, connecting: false })).toBe(false);
  });

  it("권한 재시도 간격은 정해 둔 값을 따른다", () => {
    expect(retryDelayMs(0)).toBe(500);
    expect(retryDelayMs(1)).toBe(1500);
    expect(retryDelayMs(4)).toBe(10000);
    expect(retryDelayMs(9)).toBe(10000);
  });
});
