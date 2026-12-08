/* 인증·권한 규칙 (순수 함수 — 서버와 화면이 같이 쓴다) */
import { z } from "zod";

export const ROLES = ["user", "station", "sido", "hq", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  user: "관서 담당자",
  station: "경찰서 관리자",
  sido: "시도청 관리자",
  hq: "본청 관리자",
  admin: "시스템 관리자",
};

export const ROLE_DESC: Record<Role, string> = {
  user: "자기 작업 공간만 씁니다.",
  station: "관할 지구대·파출소와 경찰서 본서의 제출 결과를 보고, 관할 계정을 관리합니다.",
  sido: "관할 경찰서 전체의 제출 결과를 보고, 관할 계정을 관리합니다.",
  hq: "18개 시도청 전체의 제출 결과를 보고, 모든 계정을 관리합니다.",
  admin: "모든 계정과 관서 목록(CSV)을 관리합니다.",
};

/** 계정의 소속 단위 */
export interface Unit {
  sido: string;
  ps: string;
  sub: string;
}

/** 화면·API에 내보내는 계정 정보 (비밀번호 해시 등 제외) */
export interface PublicUser extends Unit {
  id: string;
  loginId: string;
  name: string;
  role: Role;
  profileId: string | null;
  mustChangePw: boolean;
  disabled: boolean;
  locked: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);
export const isManager = (r: Role) => r !== "user";

/** viewer가 unit의 제출 결과를 볼 수 있나 */
export function canViewUnit(viewer: Unit & { role: Role }, unit: Unit): boolean {
  switch (viewer.role) {
    case "admin":
    case "hq":
      return true;
    case "sido":
      return !!viewer.sido && unit.sido === viewer.sido;
    case "station":
      return !!viewer.sido && !!viewer.ps && unit.sido === viewer.sido && unit.ps === viewer.ps;
    default:
      return false;
  }
}

/** actor가 줄 수 있는 역할 (자기보다 낮은 역할만) */
export function assignableRoles(actor: Role): Role[] {
  switch (actor) {
    case "admin":
      return [...ROLES];
    case "hq":
      return ["user", "station", "sido", "hq"];
    case "sido":
      return ["user", "station"];
    case "station":
      return ["user"];
    default:
      return [];
  }
}

/** actor가 target 계정을 관리(조회·수정)할 수 있나: 관할 안이고 줄 수 있는 역할일 때 */
export function canManageUser(actor: Unit & { role: Role; id: string }, target: Unit & { role: Role; id: string }): boolean {
  if (actor.id === target.id) return false; // 자기 계정은 계정 화면에서
  if (!assignableRoles(actor.role).includes(target.role)) return false;
  return canViewUnit(actor, target);
}

/** 관리자가 계정을 만들거나 옮길 때, 새 소속이 관할 안인지 */
export const canPlaceUnit = (actor: Unit & { role: Role }, unit: Unit) => canViewUnit(actor, unit);

/* ── 입력 검증 ── */

export const LoginIdSchema = z
  .string()
  .trim()
  .min(3, "아이디는 3자 이상입니다.")
  .max(40)
  .regex(/^[A-Za-z0-9._-]+$/, "아이디는 영문·숫자·. _ - 만 쓸 수 있습니다.");

export const PasswordSchema = z
  .string()
  .min(8, "비밀번호는 8자 이상입니다.")
  .max(128)
  .refine((s) => /[A-Za-z]/.test(s) && /\d/.test(s), "비밀번호에 영문과 숫자를 함께 넣으세요.");

const UnitFields = {
  sido: z.string().max(20).default(""),
  ps: z.string().max(100).default(""),
  sub: z.string().max(100).default(""),
};

export const LoginSchema = z.object({ loginId: z.string().trim().min(1, "아이디를 입력하세요."), password: z.string().min(1, "비밀번호를 입력하세요.") });
export const SetupSchema = z.object({ loginId: LoginIdSchema, password: PasswordSchema, name: z.string().trim().min(1).max(40) });
export const ChangePasswordSchema = z.object({ current: z.string().min(1), next: PasswordSchema });

export const CreateUserSchema = z.object({
  loginId: LoginIdSchema,
  name: z.string().trim().min(1, "이름을 입력하세요.").max(40),
  role: z.enum(ROLES),
  password: PasswordSchema,
  /** 기존 담당자(작업 공간)에 연결. 비우면 새 작업 공간을 만든다 */
  profileId: z.string().max(64).optional(),
  ...UnitFields,
});

export const UpdateUserSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  role: z.enum(ROLES).optional(),
  sido: z.string().max(20).optional(),
  ps: z.string().max(100).optional(),
  sub: z.string().max(100).optional(),
  disabled: z.boolean().optional(),
  unlock: z.boolean().optional(),
  resetPassword: PasswordSchema.optional(),
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

/** 세션 기간: 미사용 12시간(교대 근무), 최대 14일 */
export const SESSION_IDLE_MS = 12 * 60 * 60 * 1000;
export const SESSION_MAX_MS = 14 * 24 * 60 * 60 * 1000;
/** 비밀번호 5회 틀리면 15분 잠금 */
export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60 * 1000;

/** 소속 표시: 서울경찰청 › 서울중부경찰서 › 을지지구대 */
export function unitLabel(u: Unit): string {
  const s = u.sido ? (u.sido === "본청" ? "경찰청(본청)" : u.sido + "경찰청") : "";
  return [s, u.ps, u.sub].filter(Boolean).join(" › ") || "소속 미지정";
}

/** 관리자의 관할 범위 설명 */
export function scopeLabel(u: Unit & { role: Role }): string {
  if (u.role === "admin" || u.role === "hq") return "전국";
  if (u.role === "sido") return u.sido ? `${u.sido}경찰청 관할` : "소속 시도청 미지정";
  if (u.role === "station") return u.ps ? `${u.ps} 관할` : "소속 경찰서 미지정";
  return "본인";
}
