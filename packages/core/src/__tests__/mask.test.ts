import { describe, expect, it } from "vitest";
import {
  InputValidationError,
  isValidEmail,
  isValidGitHubUsername,
  maskEmail,
  maskUsername,
  normalizeScanInput,
  sanitizeExternalText
} from "../index";

describe("input validation", () => {
  it("accepts ordinary email addresses and rejects malformed ones", () => {
    expect(isValidEmail("alice@example.com")).toBe(true);
    expect(isValidEmail("alice+tag@sub.example.co")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("alice@example")).toBe(false);
    expect(isValidEmail("a b@example.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });

  it("validates GitHub login rules", () => {
    expect(isValidGitHubUsername("octocat")).toBe(true);
    expect(isValidGitHubUsername("a-b")).toBe(true);
    expect(isValidGitHubUsername("-octocat")).toBe(false);
    expect(isValidGitHubUsername("octocat-")).toBe(false);
    expect(isValidGitHubUsername("octo_cat")).toBe(false);
    expect(isValidGitHubUsername("a".repeat(40))).toBe(false);
  });

  it("normalizes lookups while masking the report subject", () => {
    const normalized = normalizeScanInput({
      email: "  Alice@Example.COM ",
      usernames: ["  OctoCat ", "octocat", "", "bob"],
      password: ""
    });
    expect(normalized.email).toBe("Alice@Example.COM");
    expect(normalized.lookupEmail).toBe("alice@example.com");
    expect(normalized.usernames).toEqual(["OctoCat", "bob"]);
    expect(normalized.password).toBeUndefined();
    expect(maskEmail(normalized.lookupEmail)).toBe("al***@example.com");
    expect(normalized.usernames.map(maskUsername)).toEqual(["Oc***t", "bo***b"]);
  });

  it("rejects empty, invalid and excessive inputs with actionable messages", () => {
    expect(() => normalizeScanInput({ email: " " })).toThrow(InputValidationError);
    expect(() => normalizeScanInput({ email: " " })).toThrow("请输入邮箱地址。");
    expect(() => normalizeScanInput({ email: "bad" })).toThrow("邮箱格式不正确");
    expect(() =>
      normalizeScanInput({ email: "a@example.com", usernames: ["a", "b", "c", "d"] })
    ).toThrow("最多填写 3 个 GitHub 用户名。");
    expect(() =>
      normalizeScanInput({ email: "a@example.com", usernames: ["-bad"] })
    ).toThrow("GitHub 用户名只能包含字母、数字和连字符");
    expect(() =>
      normalizeScanInput({ email: "a@example.com", password: "x".repeat(1025) })
    ).toThrow("最多 1024 个字符");
  });
});

describe("masking and external text sanitization", () => {
  it("keeps the domain but hides enough of the local part", () => {
    expect(maskEmail("alice@example.com")).toBe("al***@example.com");
    expect(maskEmail("a@b.co")).toBe("a***@b.co");
    expect(maskEmail("invalid")).toBe("***");
  });

  it("masks usernames of every length", () => {
    expect(maskUsername("octocat")).toBe("oc***t");
    expect(maskUsername("ab")).toBe("a***");
    expect(maskUsername("a")).toBe("a***");
    expect(maskUsername("  ")).toBe("***");
  });

  it("removes control/bidi characters, collapses whitespace and truncates", () => {
    expect(sanitizeExternalText("  hello\u0000\u202E   world  ")).toBe("hello world");
    expect(sanitizeExternalText(123 as unknown)).toBe("");
    const long = sanitizeExternalText("x".repeat(120), 20);
    expect(long).toHaveLength(20);
    expect(long.endsWith("…")).toBe(true);
  });
});
