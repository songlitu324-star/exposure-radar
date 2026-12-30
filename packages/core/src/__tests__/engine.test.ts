import { describe, expect, it } from "vitest";
import {
  performScan,
  reportSchema,
  type LeakCheckData,
  type ScanProviderSet
} from "../index";

function mockProviders(overrides: Partial<ScanProviderSet> = {}): ScanProviderSet {
  const base: ScanProviderSet = {
    leakCheck: async () => ({
      status: "empty",
      message: "未发现",
      data: { found: 0, fields: [], sources: [], totalSources: 0, sourcesTruncated: false }
    }),
    xposedOrNot: async () => ({
      status: "empty",
      message: "未发现",
      data: { breaches: [] }
    }),
    hibp: async () => ({
      status: "empty",
      message: "未发现",
      data: { breaches: [], totalBreaches: 0 }
    }),
    pwnedPasswords: async () => ({
      status: "empty",
      message: "未发现",
      data: { found: false, count: 0 }
    }),
    gravatar: async () => ({
      status: "empty",
      message: "未发现",
      data: { hasProfile: false }
    }),
    github: async () => ({
      status: "empty",
      message: "未发现",
      data: { profiles: [], checked: 0, failed: 0 }
    })
  };
  return { ...base, ...overrides };
}

const NOW = "2026-12-30T09:00:00.000Z";
const fixedNow = () => new Date(NOW);

describe("performScan aggregation", () => {
  it("combines sources, scores locally and never embeds raw input", async () => {
    const leakData: LeakCheckData = {
      found: 12,
      fields: ["email", "password", "phone"],
      sources: [
        { name: "ExampleBreach", date: "2025-01" },
        { name: "OtherLeak" }
      ],
      totalSources: 2,
      sourcesTruncated: false
    };
    const providers = mockProviders({
      leakCheck: async () => ({
        status: "ok",
        message: "发现记录",
        data: leakData,
        attribution: { label: "Powered by LeakCheck", url: "https://leakcheck.io/" }
      }),
      hibp: async () => ({
        status: "ok",
        message: "发现 1 个泄露",
        data: {
          breaches: [
            {
              name: "LinkedIn",
              title: "LinkedIn",
              domain: "linkedin.com",
              dataClasses: ["Email addresses", "Passwords"]
            }
          ],
          totalBreaches: 1
        }
      }),
      pwnedPasswords: async () => ({
        status: "ok",
        message: "曾出现 10 次",
        data: { found: true, count: 10 }
      }),
      github: async () => ({
        status: "ok",
        message: "发现公开账号",
        data: {
          profiles: [{ usernameMasked: "Oc***t", visibleFields: ["真实姓名"] }],
          checked: 1,
          failed: 0
        }
      })
    });

    const report = await performScan(
      {
        email: "Alice@Example.COM",
        usernames: ["OctoCat", "octocat"],
        password: "hunter2"
      },
      {
        providers,
        hibpApiKey: "test-key",
        checkGravatar: false,
        now: fixedNow,
        id: "test-report-1"
      }
    );

    expect(reportSchema.parse(report)).toBeTruthy();
    expect(report.id).toBe("test-report-1");
    expect(report.generatedAt).toBe(NOW);
    expect(report.demo).toBe(false);
    expect(report.subject).toEqual({
      emailMasked: "al***@example.com",
      usernamesMasked: ["Oc***t"]
    });

    // 3 sources, fields email/password/phone -> impact 35; pwned password -> 28; GitHub -> 4.
    expect(report.summary).toEqual({
      breachSources: 3,
      breachRecords: 12,
      exposedFieldTypes: 3,
      passwordStatus: "pwned",
      publicProfiles: 1
    });
    expect(report.score).toMatchObject({ value: 67, level: "high" });
    expect(report.findings.map((finding) => finding.id)).toEqual([
      "breach-exposure",
      "password-pwned",
      "public-github"
    ]);
    expect(report.findings[0].severity).toBe("high");
    expect(report.findings[0].scoreImpact).toBe(35);
    expect(report.findings[1].scoreImpact).toBe(28);
    expect(report.findings[2].scoreImpact).toBe(4);
    expect(report.actionPlan.slice(0, 3).map((action) => action.id)).toEqual([
      "rotate-passwords",
      "check-account-activity",
      "enable-2fa"
    ]);
    expect(report.dataQuality.status).toBe("complete");
    expect(report.ai).toBeNull();
    expect(report.sources.find((source) => source.id === "gravatar")?.status).toBe("skipped");
    expect(report.sources.find((source) => source.id === "hibp")?.status).toBe("ok");

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("Alice@Example.COM");
    expect(serialized).not.toContain("alice@example.com");
    expect(serialized).not.toContain("hunter2");
    expect(serialized).not.toContain("OctoCat");
    expect(serialized).not.toContain("test-key");
  });

  it("reports a clean low-risk result when every enabled source is empty", async () => {
    const report = await performScan(
      { email: "clean@example.com", usernames: ["octocat"] },
      { providers: mockProviders(), checkGravatar: true, checkGithub: true, now: fixedNow }
    );
    expect(report.findings).toEqual([]);
    expect(report.score).toMatchObject({ value: 0, level: "low" });
    expect(report.headline).toContain("暂未发现");
    expect(report.summary).toEqual({
      breachSources: 0,
      breachRecords: 0,
      exposedFieldTypes: 0,
      passwordStatus: "not_checked",
      publicProfiles: 0
    });
    expect(report.dataQuality).toEqual({ status: "complete" });
    expect(report.actionPlan.map((action) => action.id)).toEqual([
      "enable-2fa",
      "adopt-password-manager",
      "use-email-alias",
      "recheck-exposure"
    ]);
    expect(report.sources.find((source) => source.id === "hibp")?.status).toBe("skipped");
    expect(report.sources.find((source) => source.id === "gravatar")?.status).toBe("empty");
    expect(report.sources.find((source) => source.id === "github")?.status).toBe("empty");
  });

  it("marks the report unavailable when both core email sources fail", async () => {
    const providers = mockProviders({
      leakCheck: async () => ({ status: "error", message: "LeakCheck 网络出错" }),
      xposedOrNot: async () => ({ status: "unavailable", message: "Cloudflare 质询" })
    });
    const report = await performScan(
      { email: "alice@example.com" },
      { providers, checkGravatar: false, now: fixedNow }
    );
    expect(report.dataQuality.status).toBe("unavailable");
    expect(report.dataQuality.message).toContain("核心邮箱泄露数据源均不可用");
    expect(report.score).toMatchObject({ value: null, level: "unknown" });
    expect(report.headline).toContain("不完整");
    expect(report.findings).toEqual([]);
    expect(report.sources.find((source) => source.id === "hibp")?.status).toBe("skipped");
  });

  it("marks partial data quality when a non-essential source fails", async () => {
    const providers = mockProviders({
      xposedOrNot: async () => ({ status: "unavailable", message: "Cloudflare 质询" })
    });
    const report = await performScan(
      { email: "alice@example.com" },
      { providers, checkGravatar: false, now: fixedNow }
    );
    expect(report.dataQuality.status).toBe("partial");
    expect(report.dataQuality.message).toContain("XposedOrNot");
    expect(report.score.value).toBe(0);
  });

  it("converts thrown provider exceptions into source errors instead of rejecting", async () => {
    const providers = mockProviders({
      gravatar: async () => {
        throw new Error("socket hang up");
      }
    });
    const report = await performScan(
      { email: "alice@example.com" },
      { providers, checkGravatar: true, checkGithub: false, now: fixedNow }
    );
    const gravatar = report.sources.find((source) => source.id === "gravatar");
    expect(gravatar?.status).toBe("error");
    expect(gravatar?.message).toContain("意外错误");
    expect(report.dataQuality.status).toBe("partial");
    expect(report.schemaVersion).toBe("0.1");
  });

  it("does not call HIBP or Pwned Passwords without opt-in inputs", async () => {
    let hibpCalled = false;
    let pwnedCalled = false;
    const providers = mockProviders({
      hibp: async () => {
        hibpCalled = true;
        return { status: "ok", message: "", data: { breaches: [], totalBreaches: 0 } };
      },
      pwnedPasswords: async () => {
        pwnedCalled = true;
        return { status: "ok", message: "", data: { found: false, count: 0 } };
      }
    });
    await performScan(
      { email: "alice@example.com" },
      { providers, checkGravatar: false, now: fixedNow }
    );
    expect(hibpCalled).toBe(false);
    expect(pwnedCalled).toBe(false);
  });

  it("raises a descriptive validation error for a bad email", async () => {
    await expect(
      performScan({ email: "wrong" }, { providers: mockProviders(), now: fixedNow })
    ).rejects.toThrow("邮箱格式不正确");
  });
});
