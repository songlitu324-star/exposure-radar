export type LinkRisk = "high" | "medium" | "low" | "none";

export interface LinkAnalysis {
  domain: string;
  reserved: boolean;
  risk: LinkRisk;
  score: number;
  flags: string[];
  /** Defanged URL for evidence display; never meant to be clickable. */
  defanged: string;
  raw: string;
}

interface ExtractedLink {
  raw: string;
  start: number;
  end: number;
}

const RESERVED_TLDS = ["example", "invalid", "test", "localhost"];
const SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.cn",
  "url.cn",
  "dwz.cn",
  "suo.im",
  "is.gd",
  "ow.ly",
  "cutt.ly",
  "rebrand.ly",
  "rb.gy",
  "shorturl.at",
  "tiny.cc",
  "s.id"
]);
const SUSPICIOUS_TLDS = new Set([
  "xyz",
  "top",
  "loan",
  "work",
  "click",
  "link",
  "buzz",
  "icu",
  "vip",
  "cc",
  "rest",
  "zip",
  "mov",
  "country",
  "stream",
  "download",
  "racing",
  "win",
  "bid",
  "date",
  "review",
  "party",
  "trade",
  "men",
  "gq",
  "ml",
  "ga",
  "cf",
  "tk"
]);
const LURE_TOKENS = new Set([
  "bank",
  "banking",
  "pay",
  "payment",
  "wallet",
  "login",
  "signin",
  "verify",
  "verification",
  "secure",
  "security",
  "account",
  "update",
  "support",
  "service",
  "refund",
  "auth",
  "unlock",
  "recover",
  "bonus",
  "gift",
  "loan",
  "credit",
  "vip",
  "official",
  "center"
]);
const SENSITIVE_PARAMS = /(?:password|passwd|pwd|code|verify|token|session|account|card|idcard|redirect|return)/i;
const TRIM_TRAILING = /[.,;:!?)\]}'"、，。；：！？）】》」』]+$/u;

/**
 * Brand token -> official apex domains. Used only for static lookalike checks.
 * This is intentionally small and conservative; it does not fetch or resolve.
 */
const BRAND_OFFICIAL_APEXES: Record<string, string[]> = {
  icbc: ["icbc.com.cn"],
  ccb: ["ccb.com.cn"],
  abchina: ["abchina.com", "abchina.com.cn"],
  boc: ["boc.cn"],
  bankcomm: ["bankcomm.com"],
  cmbchina: ["cmbchina.com"],
  psbc: ["psbc.com"],
  alipay: ["alipay.com"],
  weixin: ["qq.com"],
  wechat: ["qq.com"],
  qq: ["qq.com"],
  taobao: ["taobao.com"],
  tmall: ["tmall.com"],
  jd: ["jd.com"],
  pinduoduo: ["pinduoduo.com"],
  yangkeduo: ["yangkeduo.com"],
  meituan: ["meituan.com"],
  "12306": ["12306.cn"],
  gov: ["gov.cn"]
};

const OFFICIAL_APEXES = new Set(
  Object.values(BRAND_OFFICIAL_APEXES).flat()
);

export function extractLinks(text: string): Array<{ raw: string; start: number; end: number }> {
  const found: ExtractedLink[] = [];
  const overlaps = (start: number, end: number): boolean =>
    found.some((item) => start < item.end && end > item.start);

  const candidates: Array<{ raw: string; start: number; end: number }> = [];

  const schemeRegex = /https?:\/\/[^\s<>"'，。；！？、）】》」』]+/gi;
  for (const match of text.matchAll(schemeRegex)) {
    const start = match.index ?? 0;
    let raw = match[0];
    let end = start + raw.length;
    while (raw.length > 0 && TRIM_TRAILING.test(raw)) {
      raw = raw.slice(0, -1);
      end -= 1;
    }
    candidates.push({ raw, start, end });
  }

  const bareRegex =
    /(?<![\w@.-])(?:www\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|cn|net|org|top|xyz|vip|cc|loan|work|click|link|buzz|icu|site|online|shop|info|tech|club|live|wang|ren|win|bid|date|men|review|stream|download|racing|mom|bar|rest|ink|fun|space|website|store|pro|tv|me|co|io|gov|edu|app|dev|example|invalid|test|ly|im|gd|gy|at|id)(?::\d{1,5})?(?:\/[^\s<>"'，。；！？、）】》」』]*)?/gi;
  for (const match of text.matchAll(bareRegex)) {
    const start = match.index ?? 0;
    let raw = match[0];
    let end = start + raw.length;
    while (raw.length > 0 && TRIM_TRAILING.test(raw)) {
      raw = raw.slice(0, -1);
      end -= 1;
    }
    candidates.push({ raw, start, end });
  }

  candidates.sort((a, b) => a.start - b.start || b.end - a.end);
  for (const candidate of candidates) {
    if (!candidate.raw || overlaps(candidate.start, candidate.end)) continue;
    found.push(candidate);
  }
  found.sort((a, b) => a.start - b.start);
  return found;
}

export function defangUrl(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, (scheme) => (scheme.toLowerCase() === "https://" ? "hxxps://" : "hxxp://"))
    .replace(/\./g, "[.]")
    .replace(/@/g, "[@]");
}

function tokenParts(hostname: string): string[] {
  return hostname
    .split(/[.\-_]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function isReservedDomain(hostname: string): boolean {
  const cleaned = hostname.replace(/\.$/, "");
  if (cleaned === "example.com" || cleaned === "example.net" || cleaned === "example.org") {
    return true;
  }
  const tld = cleaned.split(".").pop() ?? "";
  return RESERVED_TLDS.includes(tld);
}

function isIpLiteral(hostname: string): boolean {
  if (hostname.startsWith("[") && hostname.endsWith("]")) return true;
  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function addFlag(flags: string[], text: string, score: number): number {
  if (!flags.includes(text)) {
    flags.push(text);
    return score;
  }
  return 0;
}

function classifyLinkRisk(score: number): LinkRisk {
  if (score >= 20) return "high";
  if (score >= 10) return "medium";
  if (score > 0) return "low";
  return "none";
}

export function analyzeUrl(raw: string, textForEvidence = raw): LinkAnalysis | null {
  const candidate = raw.trim();
  if (!candidate) return null;
  let parsed: URL;
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate) ? candidate : `https://${candidate}`);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) return null;

  const labels = hostname.split(".").filter(Boolean);
  const apex = labels.slice(-2).join(".");
  const tld = labels[labels.length - 1] ?? "";
  const reserved = isReservedDomain(hostname);
  const flags: string[] = [];
  let score = 0;

  if (reserved) {
    flags.push("保留示例域名（不会真实访问）");
  }

  if (isIpLiteral(hostname)) {
    score += addFlag(flags, "直接使用 IP 地址，没有可辨认的机构域名", 22);
  }

  if (parsed.username || parsed.password) {
    score += addFlag(flags, "网址中带有 @ 用户信息，可能借此伪装真实域名", 16);
  }

  if (labels.some((label) => label.startsWith("xn--"))) {
    score += addFlag(flags, "域名使用 Punycode 编码，可能与外观相似的其他字符混淆", 16);
  }

  if (SHORTENERS.has(hostname) || SHORTENERS.has(apex)) {
    score += addFlag(flags, "使用短链接，隐藏真实落地页地址", 10);
  }

  if (SUSPICIOUS_TLDS.has(tld)) {
    score += addFlag(flags, `使用常被滥用的域名后缀 .${tld}（仅弱信号）`, 8);
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    score += addFlag(flags, "使用非标准端口", 8);
  }

  if (hostname.length > 40 || (hostname.match(/-/g) ?? []).length >= 3) {
    score += addFlag(flags, "域名较长或包含多个连字符，可能是批量生成的仿冒域名", 6);
  }

  // Reserved namespaces are inert and remain flagged as such above. Heuristics
  // still run so fictional demo samples can illustrate how lookalike domains are
  // described without ever resolving or visiting them.
  const parts = tokenParts(hostname);
  const partsSet = new Set(parts);
  for (const [brand, apexes] of Object.entries(BRAND_OFFICIAL_APEXES)) {
    if (!partsSet.has(brand)) continue;
    const official = apexes.some((item) => apex === item || hostname === item || hostname.endsWith(`.${item}`));
    if (!official) {
      score += addFlag(flags, `域名包含“${brand}”字样，但不是对应机构的官方域名`, 24);
    }
  }

  const lureHits = parts.filter((part) => LURE_TOKENS.has(part));
  if (lureHits.length >= 2 && !OFFICIAL_APEXES.has(apex)) {
    score += addFlag(flags, `域名同时包含多个金融/登录诱导词（${lureHits.slice(0, 3).join("、")}）`, 14);
  }

  if (parsed.search && SENSITIVE_PARAMS.test(parsed.search)) {
    score += addFlag(flags, "链接参数包含登录、验证码或账户等敏感字段", 6);
  }

  return {
    domain: hostname,
    reserved,
    risk: classifyLinkRisk(score),
    score: Math.min(score, 60),
    flags,
    defanged: defangUrl(textForEvidence),
    raw: candidate
  };
}

export function analyzeLinks(text: string): LinkAnalysis[] {
  const seen = new Set<string>();
  const results: LinkAnalysis[] = [];
  for (const extracted of extractLinks(text)) {
    const analyzed = analyzeUrl(extracted.raw, extracted.raw);
    if (!analyzed) continue;
    const key = analyzed.domain;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(analyzed);
  }
  return results;
}
