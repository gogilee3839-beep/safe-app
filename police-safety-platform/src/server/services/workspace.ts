import { CHAPTER_NOS, CHAPTERS } from "@/content/chapters";
import { normalizeFunctionList, normalizeFunctionName } from "@/content/functions";
import ORG0 from "@/content/data/ORG0.json";
import {
  buildAggregatePack,
  compareAggregates,
  defaultAggregate,
  parseAggregateInput,
  upsertAggregatePack,
  type AggMode,
} from "@/domain/aggregate";
import { exportWorkspaceBackup, parseBackupPayload } from "@/domain/backup";
import { CHAPTER_MODULES, chapterProgress, chapterText, isReady } from "@/domain/chapters/registry";
import { resolveCfg } from "@/domain/config";
import { buildDemoWorkspacePayload } from "@/domain/demo";
import { diagnoseWorkspace, diagnosticsToText, evaluateSafetySystemCoverage, safetySystemCoverageToText } from "@/domain/diagnostics";
import { deriveLevel, mergeOrgDirectory, orgPath, parseOrgCsv, type OrgDirectory } from "@/domain/org";
import { defaultReport, reportToMarkdown, type PromptReportData } from "@/domain/report";
import { defaultSignals, FMAP, signalsText, summarizeSignals, type SignalsData } from "@/domain/signal";
import { TRANSFER_TARGET_CHAPTER, applyWorkflowTransfer, type WorkflowTransfer } from "@/domain/workflow";
import { emptyMeta, type ChapterRecord, type OrgMeta, type Profile, type ProfileSummary, type Workspace, type WorkspacePatch, type WorkspaceView } from "@/domain/workspace";
import { NotFoundError, type Repository } from "../repositories/types";

const BASE_ORG = ORG0 as unknown as OrgDirectory;

export class WorkspaceService {
  constructor(private repo: Repository) {}

  /** 담당자가 하나도 없으면 기본 담당자를 만든다 */
  async ensureProfiles(): Promise<Profile[]> {
    const list = await this.repo.listProfiles();
    return list.length ? list : this.repo.ensureDefaultProfile("담당자 1");
  }

  /** 쿠키의 담당자 id를 검증해 현재 담당자를 정한다 */
  async resolveCurrent(cookieId: string | undefined): Promise<{ profiles: Profile[]; current: Profile }> {
    const profiles = await this.ensureProfiles();
    const current = profiles.find((p) => p.id === cookieId) ?? profiles[0];
    return { profiles, current };
  }

  summarize(ws: Workspace) {
    const cfg = resolveCfg(ws.cfg);
    return CHAPTER_NOS.map((no) => ({
      no,
      ready: isReady(no),
      progress: chapterProgress(no, ws.chapters[no]?.data, cfg),
      learned: !!ws.learned[no],
    }));
  }

  private buildProfileSummary(p: Profile, ws: Workspace): ProfileSummary {
    const chs = this.summarize(ws).filter((c) => c.ready);
    const avgProgress = chs.length ? Math.round((chs.reduce((a, c) => a + c.progress, 0) / chs.length) * 100) : 0;
    const sig = summarizeSignals(ws.signals);
    const fnCount = normalizeFunctionList(ws.meta.fns, ws.meta.fn).length;
    return {
      id: p.id,
      name: p.name,
      org: ws.meta.org,
      dept: ws.meta.dept,
      lv: ws.meta.lv,
      fnCount,
      avgProgress,
      urgentCount: sig.counts[2],
    };
  }

  async createProfile(input: { name: string; copyFromProfileId?: string; fns?: string[] }): Promise<Profile> {
    const profile = await this.repo.createProfile(input.name);
    const metaPatch: Partial<OrgMeta> = { who: input.name };
    let cfgPatch: Record<string, number> | undefined;

    if (input.copyFromProfileId) {
      const src = await this.repo.getWorkspace(input.copyFromProfileId);
      if (src.meta.sido) metaPatch.sido = src.meta.sido;
      if (src.meta.ps) metaPatch.ps = src.meta.ps;
      if (src.meta.sub) metaPatch.sub = src.meta.sub;
      if (src.meta.org) metaPatch.org = src.meta.org;
      if (Object.keys(src.cfg).length > 0) cfgPatch = { ...src.cfg };
    }

    if (input.fns?.length) {
      const cleanFns = normalizeFunctionList(input.fns);
      if (cleanFns.length) {
        metaPatch.fns = cleanFns;
        metaPatch.fn = cleanFns[0];
      }
    }

    await this.patch(profile.id, { meta: metaPatch, cfg: cfgPatch });
    return profile;
  }

  async view(cookieId: string | undefined): Promise<WorkspaceView> {
    return this.viewOf(await this.resolveCurrent(cookieId));
  }

  /** 이미 정해진 담당자(로그인 계정 등)로 작업 공간 요약 */
  async viewOf({ profiles, current }: { profiles: Profile[]; current: Profile }): Promise<WorkspaceView> {
    const ws = await this.repo.getWorkspace(current.id);
    const profileSummaries = await Promise.all(
      profiles.map(async (p) => {
        const w = p.id === current.id ? ws : await this.repo.getWorkspace(p.id);
        return this.buildProfileSummary(p, w);
      }),
    );
    return {
      profiles,
      profileSummaries,
      current,
      meta: ws.meta,
      learned: ws.learned,
      cfg: ws.cfg,
      chapters: this.summarize(ws),
      signalSummary: summarizeSignals(ws.signals),
      diagnostics: diagnoseWorkspace(ws, resolveCfg(ws.cfg)),
    };
  }

  async patch(profileId: string, p: WorkspacePatch) {
    let meta: Partial<OrgMeta> | undefined = p.meta;
    if (meta) {
      // 소속이 바뀌면 관서 단계를 다시 정한다. 본청이면 경찰서·지구대는 비운다.
      const cur = (await this.repo.getWorkspace(profileId)).meta;
      const merged = { ...cur, ...meta };
      if (merged.sido === "본청") Object.assign(merged, { ps: "", sub: "" });

      // 단일 fn과 복수 fns를 양방향으로 동기화 (구 명칭 별칭 포함)
      let fns = merged.fns ?? [];
      let fn = merged.fn ?? "";
      if (meta.fns !== undefined) {
        fns = normalizeFunctionList(meta.fns);
        if (meta.fn === undefined) fn = fns[0] ?? "";
      } else if (meta.fn !== undefined) {
        fn = normalizeFunctionName(meta.fn);
        fns = fn && fn !== "기타" ? [fn] : [];
      }
      meta = { ...meta, ps: merged.ps, sub: merged.sub, lv: deriveLevel(merged), fn, fns };
    }
    return this.repo.updateWorkspace(profileId, {
      meta,
      learned: p.learned,
      cfg: p.resetCfg ? null : p.cfg,
    });
  }

  async getChapter(profileId: string, no: number): Promise<ChapterRecord & { ready: boolean }> {
    const m = CHAPTER_MODULES[no];
    const rec = await this.repo.getChapter(profileId, no);
    if (!m) return { data: rec?.data ?? null, version: rec?.version ?? 0, updatedAt: rec?.updatedAt ?? "", ready: false };
    return { data: m.normalize(rec?.data), version: rec?.version ?? 0, updatedAt: rec?.updatedAt ?? "", ready: true };
  }

  async saveChapter(profileId: string, no: number, data: unknown, version: number) {
    const m = CHAPTER_MODULES[no];
    if (!m) throw new NotFoundError("chapter");
    const clean = m.normalize(data);
    const rec = await this.repo.saveChapter(profileId, no, clean, version);
    const ws = await this.repo.getWorkspace(profileId);
    return { ...rec, progress: chapterProgress(no, clean, resolveCfg(ws.cfg)) };
  }

  async chapterText(profileId: string, no: number) {
    const ws = await this.repo.getWorkspace(profileId);
    return chapterText(no, ws.chapters[no]?.data, resolveCfg(ws.cfg));
  }

  async transfer(profileId: string, payload: WorkflowTransfer) {
    const targetChapter = TRANSFER_TARGET_CHAPTER[payload.kind];
    const current = await this.getChapter(profileId, targetChapter);
    const res = applyWorkflowTransfer(current.data, payload);
    if (!res.added) {
      const ws = await this.repo.getWorkspace(profileId);
      return {
        added: false,
        duplicate: true,
        targetChapter,
        label: res.label,
        version: current.version,
        progress: chapterProgress(targetChapter, res.data, resolveCfg(ws.cfg)),
      };
    }
    const saved = await this.saveChapter(profileId, targetChapter, res.data, current.version);
    return {
      added: true,
      duplicate: false,
      targetChapter,
      label: res.label,
      version: saved.version,
      progress: saved.progress,
    };
  }

  /* ── 안전 신호등 ── */
  async getSignals(profileId: string) {
    const sig = await this.repo.getSignals(profileId);
    return { ...sig, summary: summarizeSignals(sig) };
  }

  async saveSignals(profileId: string, data: SignalsData, version: number) {
    const sig = await this.repo.saveSignals(profileId, data, version);
    return { ...sig, summary: summarizeSignals(sig) };
  }

  async addSignalItem(profileId: string, funcId: string, name: string) {
    if (!FMAP.some((f) => f[0] === funcId)) throw new NotFoundError("존재하지 않는 기능입니다.");
    const sig = await this.repo.addSignalItem(profileId, funcId, name);
    return { ...sig, summary: summarizeSignals(sig) };
  }

  async deleteSignalItem(profileId: string, itemId: string) {
    const sig = await this.repo.deleteSignalItem(profileId, itemId);
    return { ...sig, summary: summarizeSignals(sig) };
  }

  /* ── 조직 목록 ── */
  async getOrgDirectory(): Promise<OrgDirectory> {
    const custom = await this.repo.getCustomOrgDirectory();
    return custom ?? { date: BASE_ORG.date, src: [...BASE_ORG.src], base: true, d: BASE_ORG.d };
  }

  async importOrgCsv(files: { name: string; text: string }[]) {
    let dir = await this.getOrgDirectory();
    let okCount = 0;
    const failed: string[] = [];
    for (const f of files) {
      const parsed = parseOrgCsv(f.text);
      if (parsed) {
        dir = mergeOrgDirectory(dir, parsed, f.name);
        okCount += 1;
      } else {
        failed.push(f.name);
      }
    }
    if (okCount > 0) await this.repo.saveCustomOrgDirectory(dir);
    return { dir, okCount, failed };
  }

  async resetOrgDirectory(): Promise<OrgDirectory> {
    await this.repo.saveCustomOrgDirectory(null);
    return this.getOrgDirectory();
  }

  /* ── 취합·비교 ── */
  async buildMyPack(profileId: string) {
    const ws = await this.repo.getWorkspace(profileId);
    return buildAggregatePack({
      meta: ws.meta,
      learned: ws.learned,
      cfg: ws.cfg,
      chapters: ws.chapters,
      signals: ws.signals,
    });
  }

  async getAggregateView(profileId: string, modeOverride?: AggMode) {
    const state = await this.repo.getAggregate(profileId);
    const mode = modeOverride ?? state.mode;
    const dir = await this.getOrgDirectory();
    return {
      mode,
      packs: state.packs,
      comparison: compareAggregates(state.packs, mode, dir),
    };
  }

  async addAggregatePacks(profileId: string, inputs: (string | unknown)[], includeSelf = false) {
    const ws = await this.repo.getWorkspace(profileId);
    const cfg = resolveCfg(ws.cfg);
    const state = await this.repo.getAggregate(profileId);
    let packs = state.packs;
    let added = 0;
    let invalid = 0;

    if (includeSelf) {
      const mine = await this.buildMyPack(profileId);
      packs = upsertAggregatePack(packs, mine);
      added += 1;
    }

    for (const raw of inputs) {
      const parsed = parseAggregateInput(raw, cfg);
      if (parsed) {
        packs = upsertAggregatePack(packs, parsed);
        added += 1;
      } else {
        invalid += 1;
      }
    }

    const saved = await this.repo.saveAggregate(profileId, { mode: state.mode, packs });
    const dir = await this.getOrgDirectory();
    return { added, invalid, mode: saved.mode, packs: saved.packs, comparison: compareAggregates(saved.packs, saved.mode, dir) };
  }

  async setAggregateMode(profileId: string, mode: AggMode) {
    const state = await this.repo.getAggregate(profileId);
    const saved = await this.repo.saveAggregate(profileId, { mode, packs: state.packs });
    const dir = await this.getOrgDirectory();
    return { mode: saved.mode, packs: saved.packs, comparison: compareAggregates(saved.packs, saved.mode, dir) };
  }

  async removeAggregatePack(profileId: string, index: number | "all") {
    const state = await this.repo.getAggregate(profileId);
    const packs = index === "all" ? [] : state.packs.filter((_, i) => i !== index);
    const saved = await this.repo.saveAggregate(profileId, { mode: state.mode, packs });
    const dir = await this.getOrgDirectory();
    return { mode: saved.mode, packs: saved.packs, comparison: compareAggregates(saved.packs, saved.mode, dir) };
  }

  /* ── 백업·복원·전체 초기화 ── */
  async exportBackup(profileId: string) {
    const ws = await this.repo.getWorkspace(profileId);
    return exportWorkspaceBackup(ws);
  }

  async importBackup(profileId: string, raw: string | unknown) {
    const parsed = parseBackupPayload(raw);
    if (!parsed) return null;
    await this.repo.replaceWorkspace(profileId, {
      meta: parsed.meta,
      learned: parsed.learned,
      cfg: parsed.cfg,
      chapters: parsed.chapters,
      signals: parsed.signals,
      aggregate: parsed.aggregate,
      report: parsed.report,
    });
    return { source: parsed.source, chapterCount: parsed.chapterCount };
  }

  async resetWorkspace(profileId: string) {
    await this.repo.replaceWorkspace(profileId, {
      meta: emptyMeta(),
      learned: {},
      cfg: {},
      chapters: {},
      signals: defaultSignals(),
      aggregate: defaultAggregate(),
      report: defaultReport(),
    });
  }

  /** 시연용 샘플 관서 데이터 채우기 */
  async loadDemo(profileId: string) {
    const payload = buildDemoWorkspacePayload();
    await this.repo.replaceWorkspace(profileId, payload);
    return { org: payload.meta.org };
  }

  /* ── 프롬프트 보고서 ── */
  async getReport(profileId: string) {
    const ws = await this.repo.getWorkspace(profileId);
    const rep = ws.report!;
    return { ...rep, date: ws.meta.date };
  }

  async saveReport(profileId: string, data: PromptReportData, version: number) {
    return this.repo.saveReport(profileId, data, version);
  }

  async reportMarkdown(profileId: string) {
    const ws = await this.repo.getWorkspace(profileId);
    return reportToMarkdown(ws.report!, ws.meta.date);
  }

  /** 종합 결과 데이터 + 텍스트 (1~16장 + 교차 진단 TOP 5 + 안전 신호등 요약) */
  async summaryData(profileId: string, profileName: string) {
    const ws = await this.repo.getWorkspace(profileId);
    const cfg = resolveCfg(ws.cfg);
    const m = ws.meta;
    const learnedN = Object.values(ws.learned).filter(Boolean).length;
    const fnLabel = m.fns?.length ? m.fns.join(", ") : m.fn || "미입력";
    const diagnostics = diagnoseWorkspace(ws, cfg);
    const chapters = CHAPTER_NOS.filter((no) => isReady(no)).map((no) => ({
      no,
      title: CHAPTERS[no - 1].title,
      progress: chapterProgress(no, ws.chapters[no]?.data, cfg),
      learned: !!ws.learned[no],
      text: chapterText(no, ws.chapters[no]?.data, cfg),
    }));
    const signalSummary = summarizeSignals(ws.signals);
    const signalText = signalsText(ws.signals ?? defaultSignals(), m);
    const safetySystemCoverage = evaluateSafetySystemCoverage(chapters);

    let t = `[경찰 안전문화 학습·진단]\n관서: ${m.org || "미입력"} / 소속: ${orgPath(m) || "미입력"}${m.dept ? ` / 소속 부서: ${m.dept}` : ""} / 우리 관서 단계: ${m.lv || "미입력"} / 담당 기능: ${fnLabel} / 작성: ${m.who || "미입력"} / 담당자: ${profileName} / 일자: ${m.date || ""}\n학습 완료: ${learnedN}/${CHAPTER_NOS.length}장\n\n`;
    t += diagnosticsToText(diagnostics);
    t += safetySystemCoverageToText(safetySystemCoverage);
    for (const ch of chapters) t += ch.text + "\n";
    t += signalText + "\n";
    t += "※ 해석 기준값은 관서·부서 실정에 맞게 조정하는 기본 초안입니다.\n";

    return {
      text: t,
      diagnostics,
      safetySystemCoverage,
      meta: m,
      profileName,
      learnedN,
      chapters,
      signalSummary,
      signalText,
    };
  }

  /** 종합 결과 텍스트 (원본 allText 호환) */
  async summaryText(profileId: string, profileName: string) {
    const data = await this.summaryData(profileId, profileName);
    return data.text;
  }
}
