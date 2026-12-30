import { sha1Hex } from "../mask";
import type { Attribution } from "../schema";
import { isAbortError, requestText } from "./http";
import { skipped, type ProviderOutcome, type RequestOptions } from "./types";

export interface PwnedPasswordData {
  found: boolean;
  count: number;
}

const ATTRIBUTION: Attribution = {
  label: "Pwned Passwords (Have I Been Pwned)",
  url: "https://haveibeenpwned.com/Passwords"
};

const ENDPOINT = "https://api.pwnedpasswords.com/range";

/**
 * Pwned Passwords k-匿名查询：只发送 SHA-1 前 5 位，要求服务端加填充。
 * 明文密码与完整哈希都不会离开本机，也不会被记录在错误信息中。
 */
export async function checkPwnedPassword(
  password: string,
  options: RequestOptions = {}
): Promise<ProviderOutcome<PwnedPasswordData>> {
  if (!password) {
    return skipped<PwnedPasswordData>("未输入待检测密码，已跳过。");
  }

  const digest = sha1Hex(password).toUpperCase();
  const prefix = digest.slice(0, 5);
  const suffix = digest.slice(5);
  const url = `${ENDPOINT}/${prefix}`;

  try {
    const response = await requestText(
      url,
      {
        method: "GET",
        headers: {
          Accept: "text/plain",
          "Add-Padding": "true"
        }
      },
      options
    );

    if (!response.ok) {
      return {
        status: response.status === 429 || response.status >= 500 ? "unavailable" : "error",
        message:
          response.status === 429
            ? "Pwned Passwords 请求过于频繁，本次未完成密码检查。"
            : `Pwned Passwords 返回 HTTP ${response.status}，本次未完成密码检查。`,
        attribution: ATTRIBUTION
      };
    }

    const lines = response.text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    let sawEntry = false;
    let count = 0;
    for (const line of lines) {
      const separator = line.indexOf(":");
      if (separator <= 0) continue;
      sawEntry = true;
      const lineSuffix = line.slice(0, separator).trim().toUpperCase();
      if (lineSuffix !== suffix) continue;
      const parsed = Number.parseInt(line.slice(separator + 1).trim(), 10);
      if (Number.isFinite(parsed) && parsed > 0) count = parsed;
      break;
    }

    if (!sawEntry) {
      return {
        status: "error",
        message: "Pwned Passwords 返回了无法解析的数据。",
        attribution: ATTRIBUTION
      };
    }

    if (count > 0) {
      return {
        status: "ok",
        message: `该密码在 Pwned Passwords 中出现过 ${count.toLocaleString("zh-CN")} 次，请立即更换。`,
        data: { found: true, count },
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "empty",
      message: "未在 Pwned Passwords 中发现该密码（仍建议使用独一无二的长密码）。",
      data: { found: false, count: 0 },
      attribution: ATTRIBUTION
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "unavailable",
        message: "Pwned Passwords 请求超时，本次未完成密码检查。",
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "unavailable",
      message: "Pwned Passwords 网络不可达或服务暂时不可用。",
      attribution: ATTRIBUTION
    };
  }
}
