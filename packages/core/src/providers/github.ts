import { maskUsername } from "../mask";
import type { Attribution } from "../schema";
import { isAbortError, requestJson } from "./http";
import { skipped, type ProviderOutcome, type RequestOptions } from "./types";

export interface GitHubProfile {
  usernameMasked: string;
  visibleFields: string[];
}

export interface GitHubData {
  profiles: GitHubProfile[];
  checked: number;
  failed: number;
}

const ATTRIBUTION: Attribution = {
  label: "GitHub REST API",
  url: "https://docs.github.com/rest/users/users"
};

const ENDPOINT = "https://api.github.com/users";

function visibleFields(record: Record<string, unknown>): string[] {
  const fields: string[] = [];
  const hasText = (value: unknown): boolean => typeof value === "string" && value.trim().length > 0;
  if (hasText(record.name)) fields.push("真实姓名");
  if (hasText(record.company)) fields.push("公司/组织");
  if (hasText(record.location)) fields.push("所在地");
  if (hasText(record.blog)) fields.push("个人网站/博客");
  if (hasText(record.bio)) fields.push("个人简介");
  if (hasText(record.twitter_username)) fields.push("X（Twitter）账号");
  if (hasText(record.email)) fields.push("公开邮箱");
  return fields;
}

type UserLookup =
  | { kind: "found"; profile: GitHubProfile }
  | { kind: "not_found" }
  | { kind: "error"; retryable: boolean };

/**
 * GitHub 公开用户资料：只记录是否存在公开账号，以及公开显示了哪些身份字段类别；
 * 不保存 bio、公司名、所在地等字段值；返回的用户名也先打码。
 */
export async function checkGitHub(
  usernames: string[],
  options: RequestOptions = {}
): Promise<ProviderOutcome<GitHubData>> {
  const cleaned = usernames.map((name) => name.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return skipped<GitHubData>("未提供 GitHub 用户名或已关闭 GitHub 检查，已跳过。");
  }

  const lookups = await Promise.all(
    cleaned.map(async (username): Promise<UserLookup> => {
      const url = `${ENDPOINT}/${encodeURIComponent(username)}`;
      try {
        const response = await requestJson<unknown>(
          url,
          {
            method: "GET",
            headers: {
              Accept: "application/vnd.github+json",
              "X-GitHub-Api-Version": "2022-11-28"
            }
          },
          options
        );
        if (response.status === 404) return { kind: "not_found" };
        if (response.status === 200 && response.data && typeof response.data === "object" && !Array.isArray(response.data)) {
          const record = response.data as Record<string, unknown>;
          const login =
            typeof record.login === "string" && record.login.trim()
              ? record.login.trim()
              : username;
          return {
            kind: "found",
            profile: {
              usernameMasked: maskUsername(login),
              visibleFields: visibleFields(record)
            }
          };
        }
        const retryable = response.status === 403 || response.status === 429 || response.status >= 500;
        return { kind: "error", retryable };
      } catch (error) {
        return { kind: "error", retryable: isAbortError(error) || true };
      }
    })
  );

  const failedLookups = lookups.filter(
    (lookup): lookup is Extract<UserLookup, { kind: "error" }> => lookup.kind === "error"
  );
  const failed = failedLookups.length;
  const profiles = lookups
    .filter((lookup): lookup is Extract<UserLookup, { kind: "found" }> => lookup.kind === "found")
    .map((lookup) => lookup.profile);
  const checked = cleaned.length;
  const data: GitHubData = { profiles, checked, failed };

  if (failed === checked) {
    const allRetryable = failedLookups.every((lookup) => lookup.retryable);
    return {
      status: allRetryable ? "unavailable" : "error",
      message: allRetryable
        ? "GitHub 查询受限或网络不可用，本次未能检查提供的用户名。"
        : "GitHub 返回了异常响应，本次未能检查提供的用户名。",
      attribution: ATTRIBUTION
    };
  }
  if (failed > 0) {
    return {
      status: "partial",
      message: `检查了 ${checked} 个用户名：发现 ${profiles.length} 个公开账号，${failed} 个因限流、网络或上游异常未能完成。`,
      data,
      attribution: ATTRIBUTION
    };
  }
  if (profiles.length > 0) {
    return {
      status: "ok",
      message: `检查了 ${checked} 个用户名，发现 ${profiles.length} 个公开 GitHub 账号。`,
      data,
      attribution: ATTRIBUTION
    };
  }
  return {
    status: "empty",
    message: `检查了 ${checked} 个用户名，未发现对应的公开 GitHub 账号。`,
    data,
    attribution: ATTRIBUTION
  };
}
