import { md5Hex } from "../mask";
import type { Attribution } from "../schema";
import { isAbortError, requestText } from "./http";
import type { ProviderOutcome, RequestOptions } from "./types";

export interface GravatarData {
  hasProfile: boolean;
}

const ATTRIBUTION: Attribution = {
  label: "Gravatar",
  url: "https://gravatar.com/"
};

/**
 * 通过邮箱 MD5 请求 Gravatar 头像端点（d=404 时无资料返回 404）。
 * 只判断是否存在公开头像/资料，不读取、不保存任何资料内容。
 */
export async function checkGravatar(
  email: string,
  options: RequestOptions = {}
): Promise<ProviderOutcome<GravatarData>> {
  const hash = md5Hex(email.trim().toLowerCase());
  const url = `https://secure.gravatar.com/avatar/${hash}?d=404&s=1`;
  try {
    const response = await requestText(
      url,
      { method: "GET", headers: { Accept: "image/*" } },
      options
    );

    if (response.status === 200) {
      return {
        status: "ok",
        message: "检测到与邮箱关联的公开 Gravatar 头像/资料。",
        data: { hasProfile: true },
        attribution: ATTRIBUTION
      };
    }
    if (response.status === 404) {
      return {
        status: "empty",
        message: "未检测到与该邮箱关联的公开 Gravatar 头像/资料。",
        data: { hasProfile: false },
        attribution: ATTRIBUTION
      };
    }
    if (response.status === 429) {
      return {
        status: "unavailable",
        message: "Gravatar 请求过于频繁，本次未完成公开资料检查。",
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "error",
      message: `Gravatar 返回 HTTP ${response.status}，本次未完成公开资料检查。`,
      attribution: ATTRIBUTION
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "unavailable",
        message: "Gravatar 请求超时，本次未完成公开资料检查。",
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "unavailable",
      message: "Gravatar 网络不可达，本次未完成公开资料检查。",
      attribution: ATTRIBUTION
    };
  }
}
