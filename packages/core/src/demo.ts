import { performScan, type ScanProviderSet } from "./engine";
import { maskUsername } from "./mask";
import type { ProviderOutcome } from "./providers/types";
import type { Report } from "./schema";

export const DEMO_FIXTURE = {
  email: "xiaoyu.demo@example.com",
  usernames: ["xiaoyu-dev"],
  /** 仅用于触发演示数据源，不是真实密码，也不会离开本机。 */
  password: "demo-placeholder-password"
} as const;

export const DEMO_REPORT_ID = "demo-report-0001";

export interface DemoScanOptions {
  now?: () => Date;
  id?: string;
}

const DEMO_LEAKCHECK_ATTRIBUTION = {
  label: "Powered by LeakCheck",
  url: "https://leakcheck.io/"
};
const DEMO_XPOSED_ATTRIBUTION = {
  label: "XposedOrNot API",
  url: "https://xposedornot.com/"
};
const DEMO_GRAVATAR_ATTRIBUTION = {
  label: "Gravatar",
  url: "https://gravatar.com/"
};
const DEMO_GITHUB_ATTRIBUTION = {
  label: "GitHub REST API",
  url: "https://docs.github.com/rest/users/users"
};

const DEMO_BREACH_SOURCES = [
  { name: "BookNest.example", date: "2026-09" },
  { name: "FitTrack.example", date: "2025-11" },
  { name: "CloudNotes.example", date: "2024-06" },
  { name: "GameHub.example", date: "2023-08" },
  { name: "TravelMate.example", date: "2022-12" },
  { name: "ForumBoard.example", date: "2021-04" },
  { name: "ShopFront.example", date: "2020-10" }
];

function skippedOutcome<T>(message: string): Promise<ProviderOutcome<T>> {
  return Promise.resolve({ status: "skipped", message });
}

/** 完全离线的演示数据源：所有名称与域名均为虚构，不发起任何网络请求。 */
const demoProviders: ScanProviderSet = {
  leakCheck: async () => ({
    status: "ok",
    message: "LeakCheck 发现 14 条公开泄露记录，涉及 7 个来源。",
    data: {
      found: 14,
      fields: [
        "email",
        "password",
        "name",
        "phone",
        "address",
        "city",
        "dob",
        "ip",
        "username",
        "company_name",
        "gender"
      ],
      sources: DEMO_BREACH_SOURCES,
      totalSources: DEMO_BREACH_SOURCES.length,
      sourcesTruncated: false
    },
    attribution: DEMO_LEAKCHECK_ATTRIBUTION
  }),
  xposedOrNot: async () => ({
    status: "ok",
    message: "XposedOrNot 发现 2 个相关泄露来源。",
    data: { breaches: ["BookNest.example", "GameHub.example"] },
    attribution: DEMO_XPOSED_ATTRIBUTION
  }),
  hibp: () => skippedOutcome("未提供 HIBP API Key，已跳过（可选增强数据源）。"),
  pwnedPasswords: async () => ({
    status: "ok",
    message: "该密码在 Pwned Passwords 中出现过 23,000 次，请立即更换。",
    data: { found: true, count: 23000 }
  }),
  gravatar: async () => ({
    status: "ok",
    message: "检测到与邮箱关联的公开 Gravatar 头像/资料。",
    data: { hasProfile: true },
    attribution: DEMO_GRAVATAR_ATTRIBUTION
  }),
  github: async () => ({
    status: "ok",
    message: "检查了 1 个用户名，发现 1 个公开 GitHub 账号。",
    data: {
      profiles: [
        {
          usernameMasked: maskUsername(DEMO_FIXTURE.usernames[0]),
          visibleFields: ["真实姓名", "所在地", "公司/组织"]
        }
      ],
      checked: 1,
      failed: 0
    },
    attribution: DEMO_GITHUB_ATTRIBUTION
  })
};

/** 生成内置演示报告：无需 Key、不联网，用于零配置体验与界面展示。 */
export async function performDemoScan(options: DemoScanOptions = {}): Promise<Report> {
  return performScan(
    {
      email: DEMO_FIXTURE.email,
      usernames: [...DEMO_FIXTURE.usernames],
      password: DEMO_FIXTURE.password
    },
    {
      providers: demoProviders,
      demo: true,
      id: options.id?.trim() || DEMO_REPORT_ID,
      now: options.now
    }
  );
}
