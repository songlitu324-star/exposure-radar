import { describe, expect, it } from "vitest";
import { analyzeLinks, analyzeUrl, defangUrl, extractLinks } from "../index";

describe("message link extraction", () => {
  it("extracts scheme URLs and bare short links while ignoring email addresses", () => {
    const text = "联系 foo@example.com，或访问 https://www.example.com/a?b=1。再看 bit.ly/abcd 和 https://www.example.com/other";
    expect(extractLinks(text).map((item) => item.raw)).toEqual([
      "https://www.example.com/a?b=1",
      "bit.ly/abcd",
      "https://www.example.com/other"
    ]);
  });

  it("trims trailing punctuation and deduplicates links by domain", () => {
    expect(extractLinks("请点击 https://example.org/path）。").map((item) => item.raw)).toEqual([
      "https://example.org/path"
    ]);
    const links = analyzeLinks("看 https://a.example.com/x 和 https://a.example.com/y");
    expect(links).toHaveLength(1);
    expect(links[0].domain).toBe("a.example.com");
  });

  it("rejects unsupported schemes and empty input", () => {
    expect(analyzeUrl("")).toBeNull();
    expect(analyzeUrl("   ")).toBeNull();
    expect(analyzeUrl("ftp://example.com/file")).toBeNull();
    expect(analyzeUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("defangUrl", () => {
  it("neutralizes http, https, dots and at signs", () => {
    expect(defangUrl("https://a.b/c@d")).toBe("hxxps://a[.]b/c[@]d");
    expect(defangUrl("HTTP://Example.com/path")).toBe("hxxp://Example[.]com/path");
  });
});

describe("analyzeUrl static heuristics", () => {
  it("does not flag an official brand domain merely for login-like paths", () => {
    const result = analyzeUrl("https://www.icbc.com.cn/verify/login");
    expect(result).toMatchObject({ domain: "www.icbc.com.cn", reserved: false, risk: "none", score: 0 });
    expect(result?.flags).toEqual([]);
  });

  it("marks shorteners as a medium risk", () => {
    expect(analyzeUrl("https://bit.ly/3abc")).toMatchObject({ risk: "medium", score: 10 });
    expect(analyzeUrl("https://bit.ly/3abc")?.flags[0]).toContain("短链接");
  });

  it("scores IP literals plus sensitive query parameters as high risk", () => {
    const result = analyzeUrl("http://192.168.1.10/login?account=1");
    expect(result).toMatchObject({ risk: "high", score: 28, reserved: false });
    expect(result?.flags).toEqual(
      expect.arrayContaining(["直接使用 IP 地址，没有可辨认的机构域名", "链接参数包含登录、验证码或账户等敏感字段"])
    );
  });

  it("flags userinfo disguise and punycode domains", () => {
    const userinfo = analyzeUrl("http://icbc.com.cn@phish.example.invalid/login");
    expect(userinfo).toMatchObject({
      domain: "phish.example.invalid",
      reserved: true,
      risk: "medium",
      score: 16
    });
    expect(userinfo?.flags.join("；")).toContain("用户信息");
    expect(userinfo?.defanged).toContain("[@]");

    const punycode = analyzeUrl("https://xn--bcher-kva.example/login");
    expect(punycode?.flags.join("；")).toContain("Punycode");
    expect(punycode?.risk).toBe("high");
  });

  it("flags a brand lookalike but not the official apex", () => {
    const lookalike = analyzeUrl("https://icbc-login.example.invalid/verify");
    expect(lookalike?.flags.join("；")).toContain("不是对应机构的官方域名");
    expect(lookalike?.risk).toBe("high");
    expect(lookalike?.reserved).toBe(true);

    const deceptiveSubdomain = analyzeUrl("https://icbc.com.cn.evil.top/login");
    expect(deceptiveSubdomain?.flags.join("；")).toContain("不是对应机构的官方域名");
    expect(deceptiveSubdomain).toMatchObject({ risk: "high", score: 32 });
  });

  it("treats suspicious TLDs plus lure words as stronger than either alone", () => {
    const result = analyzeUrl("http://pay-verify.xyz/account");
    expect(result).toMatchObject({ risk: "high", score: 22 });
    expect(result?.flags.join("；")).toContain("常被滥用的域名后缀 .xyz");
    expect(result?.flags.join("；")).toContain("金融/登录诱导词");
  });

  it("keeps reserved example domains inert but still illustrative", () => {
    const result = analyzeUrl("https://example.org:8443/login");
    expect(result).toMatchObject({ domain: "example.org", reserved: true, risk: "low", score: 8 });
    expect(result?.flags).toEqual(["保留示例域名（不会真实访问）", "使用非标准端口"]);
  });

  it("caps link score at 60", () => {
    const result = analyzeUrl("http://icbc-login-verify.secure.account.example.invalid:8443/login?account=1");
    expect(result?.score).toBeLessThanOrEqual(60);
    expect(result?.risk).toBe("high");
  });
});
