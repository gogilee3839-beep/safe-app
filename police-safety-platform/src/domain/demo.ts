import { buildAggregatePack, type AggregateState } from "./aggregate";
import { ch01 } from "./chapters/ch01";
import { ch05 } from "./chapters/ch05";
import { ch06, newTask6 } from "./chapters/ch06";
import { ch09 } from "./chapters/ch09";
import { ch10 } from "./chapters/ch10";
import { ch12 } from "./chapters/ch12";
import { today } from "./chapters/types";
import { defaultReport } from "./report";
import { defaultSignals } from "./signal";
import type { OrgMeta } from "./workspace";
import type { WorkspaceReplacePayload } from "@/server/repositories/types";

function sampleOf<D>(mod: { defaults: () => D; normalize: (raw: unknown) => D; sample?: (d: D) => D }): D {
  const base = mod.defaults();
  return mod.normalize(mod.sample ? mod.sample(base) : base);
}

/** 미팅·교육 시연 시 1클릭으로 채우는 익명화 샘플 관서 작업 공간 데이터 */
export function buildDemoWorkspacePayload(): WorkspaceReplacePayload {
  const d = today();
  const meta: OrgMeta = {
    org: "서울종로경찰서 범죄예방대응과",
    who: "범죄예방·지역경찰 담당",
    date: d,
    sido: "서울",
    lv: "경찰서",
    ps: "서울종로경찰서",
    sub: "",
    dept: "행정·예방 › 범죄예방대응과",
    fn: "범죄예방대응국",
    fns: ["범죄예방대응국", "생활안전교통국"],
  };

  const learned: Record<string, boolean> = {
    "1": true,
    "5": true,
    "9": true,
    "10": true,
    "11": true,
    "12": true,
  };

  const d06 = sampleOf(ch06);
  d06.tasks.push({
    ...newTask6(),
    t: "도보·차량 순찰 보호장구 및 무전기 일제 점검",
    o: "범죄예방계",
    s: "2026-01-05",
    e: "2026-01-20",
    r: "야간 순찰 시 2인 1조·무전 교신 절차 보완",
    st: 0,
  });

  const chapters: Record<string, unknown> = {
    "1": sampleOf(ch01),
    "5": sampleOf(ch05),
    "6": ch06.normalize(d06),
    "9": sampleOf(ch09),
    "10": sampleOf(ch10),
    "12": sampleOf(ch12),
  };

  const signals = defaultSignals();
  signals.fm.lp1 = { who: "순찰1팀", st: 2, rk: "심야 112 단독 출동 시 돌발 피습 우려", nx: "2인 1조 출동 및 방검복 착용 확인" };
  signals.fm.tr1 = { who: "", st: 2, rk: "야간 간선도로 단속 시 후방 추돌 위험", nx: "" };
  signals.fm.lp2 = { who: "순찰2팀", st: 1, rk: "주취자 대응 방검장갑 일부 노후", nx: "보호장구 교체 요청(6장 연계)" };
  signals.fm.ls1 = { who: "범죄예방계", st: 1, rk: "다중밀집 골목 순찰 동선 현행화 필요", nx: "취약지 합동 순찰 재조정" };
  signals.fm.wy1 = { who: "여청수사팀", st: 1, rk: "가정폭력 재발 가정 진입 시 정보 공유 지연", nx: "112 이력 사전 브리핑 정례화" };
  signals.fm.gd1 = { who: "경비계", st: 1, rk: "대규모 집회 펜스 설치 시 협착 주의", nx: "2인 1조 체결 교육" };
  for (const id of ["ls2", "ls3", "lp3", "lp4", "sit1", "sit2", "sit3", "tr2", "tr3", "ad1"]) {
    signals.fm[id] = { who: "담당 계·팀", st: 0, rk: "", nx: "" };
  }

  const packSelf = buildAggregatePack({ meta, learned, cfg: {}, chapters, signals });
  const peerSig = defaultSignals();
  peerSig.fm.lp1 = { who: "", st: 1, rk: "", nx: "" };
  peerSig.fm.tr1 = { who: "", st: 2, rk: "", nx: "" };
  peerSig.fm.gd1 = { who: "", st: 0, rk: "", nx: "" };
  const packPeer = buildAggregatePack({
    meta: {
      org: "서울중부경찰서",
      who: "안전총괄",
      date: d,
      sido: "서울",
      lv: "경찰서",
      ps: "서울중부경찰서",
      sub: "",
      dept: "행정·예방 › 경무과",
      fn: "경무인사기획관·기획조정관",
      fns: ["경무인사기획관·기획조정관", "범죄예방대응국"],
    },
    learned: { "1": true, "5": true, "9": true, "10": true },
    cfg: {},
    chapters: { "6": chapters["6"], "10": chapters["10"] },
    signals: peerSig,
  });

  const aggregate: AggregateState = {
    mode: "org",
    packs: [packSelf, packPeer],
  };

  return {
    meta,
    learned,
    cfg: {},
    chapters,
    signals,
    aggregate,
    report: defaultReport(),
  };
}
