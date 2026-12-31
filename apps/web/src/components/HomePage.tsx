import { useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  ListChecks,
  LockKeyhole,
  Mail,
  ScanSearch,
  Server,
  ShieldCheck,
  Sparkles,
  TriangleAlert
} from "lucide-react";
import type { AppConfig, ScanInput } from "../api";

interface HomePageProps {
  config: AppConfig | null;
  serverStatus: "checking" | "ready" | "offline";
  loading: boolean;
  error: string | null;
  onRetryConfig: () => void | Promise<void>;
  onScan: (input: ScanInput) => Promise<void>;
  onDemo: () => Promise<void>;
  onOpenScam: () => void;
}

interface FormErrors {
  email?: string;
  github?: string;
  password?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GITHUB_USERNAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

function parseUsernames(value: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of value.split(/[\s,，;；]+/)) {
    const name = part.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(name);
    }
  }
  return result;
}

export function HomePage({
  config,
  serverStatus,
  loading,
  error,
  onRetryConfig,
  onScan,
  onDemo,
  onOpenScam
}: HomePageProps) {
  const [email, setEmail] = useState("");
  const [githubInput, setGithubInput] = useState("");
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [checkGravatar, setCheckGravatar] = useState(true);
  const [checkGithub, setCheckGithub] = useState(true);
  const [hibpKey, setHibpKey] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  const emailRef = useRef<HTMLInputElement>(null);
  const githubRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const unavailable = serverStatus !== "ready" || loading;

  function clearError(key: keyof FormErrors): void {
    setErrors((current) => {
      if (!current[key]) return current;
      return { ...current, [key]: undefined };
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "请输入邮箱地址。";
    } else if (trimmedEmail.length > 254) {
      nextErrors.email = "邮箱长度不能超过 254 个字符。";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "邮箱格式不正确，请检查后重试。";
    }

    const usernames = parseUsernames(githubInput);
    if (usernames.length > 3) {
      nextErrors.github = "最多填写 3 个 GitHub 用户名。";
    } else {
      const invalid = usernames.find((name) => !GITHUB_USERNAME_PATTERN.test(name));
      if (invalid) {
        nextErrors.github =
          "GitHub 用户名只能包含字母、数字和单个连字符，且不能以连字符开头或结尾（最长 39 位）。";
      }
    }

    if (passwordEnabled) {
      if (!password) {
        nextErrors.password = "请输入待检测密码，或关闭密码检查。";
      } else if (password.length > 1024) {
        nextErrors.password = "待检测密码过长（最多 1024 个字符）。";
      }
    }

    setErrors(nextErrors);
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.github) {
      setShowAdvanced(true);
      window.setTimeout(() => githubRef.current?.focus(), 0);
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    const payload: ScanInput = {
      email: trimmedEmail,
      options: {
        checkGravatar,
        checkGithub,
        ...(hibpKey.trim() ? { hibpApiKey: hibpKey.trim() } : {})
      }
    };
    if (usernames.length > 0) payload.usernames = usernames;
    if (passwordEnabled && password) payload.password = password;
    void onScan(payload);
  }

  return (
    <div className="home-page">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="pulse-dot" aria-hidden="true" />
            反开盒体检 · 骗术雷达 · v0.2
          </p>
          <h1 id="hero-title">
            先看清暴露，
            <br />
            <span className="text-gradient">再决定加固。</span>
          </h1>
          <p className="hero-lead">
            暴露面雷达把公开泄露索引与公开资料痕迹，整理成一份说人话的体检报告：风险在哪、今天先做什么、为什么。
            查询在本机完成，不需要注册，默认不调用 AI。
          </p>
          <ul className="trust-list" aria-label="产品特性">
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              本地处理
            </li>
            <li>
              <KeyRound size={15} aria-hidden="true" />
              零 Key 可用
            </li>
            <li>
              <Sparkles size={15} aria-hidden="true" />
              AI 只读脱敏摘要
            </li>
            <li>
              <ShieldCheck size={15} aria-hidden="true" />
              开源可核查
            </li>
          </ul>
          <p className="hero-privacy-note">
            <LockKeyhole size={15} aria-hidden="true" />
            报告只在当前页面内存中；刷新即清空，除非你主动导出。
          </p>
          <div className="hero-scam-entry">
            <div className="hero-scam-entry-copy">
              <span className="hero-scam-entry-label">
                <CircleAlert size={15} aria-hidden="true" />
                新增 · 骗术雷达
              </span>
              <strong>收到可疑短信或链接？先别点，先鉴别。</strong>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenScam}
            >
              去鉴别
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="scan-card-wrap">
          <section className="scan-card glass-panel" aria-labelledby="scan-title">
            <div className="scan-card-head">
              <div>
                <p className="eyebrow eyebrow-small">LOCAL SELF-CHECK</p>
                <h2 id="scan-title">开始一次暴露面体检</h2>
                <p className="scan-subtitle">输入常用邮箱即可开始，其他都是可选项。</p>
              </div>
              <span className="local-badge">
                <Server size={13} aria-hidden="true" />
                仅本机服务
              </span>
            </div>

            {serverStatus === "offline" && (
              <div className="server-banner" role="alert">
                <CircleAlert size={18} aria-hidden="true" />
                <div>
                  <strong>本地服务未连接</strong>
                  <p>
                    请在项目根目录运行 <code>pnpm start</code>，开发时运行 <code>pnpm dev</code>，然后重试。
                  </p>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void onRetryConfig()}>
                  重试连接
                </button>
              </div>
            )}

            {error && serverStatus !== "offline" && (
              <div className="form-alert" role="alert">
                <CircleAlert size={17} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="email">邮箱地址</label>
                <div className={`input-wrap ${errors.email ? "has-error" : ""}`}>
                  <Mail size={17} className="input-icon" aria-hidden="true" />
                  <input
                    ref={emailRef}
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    spellCheck={false}
                    placeholder="name@example.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      clearError("email");
                    }}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "email-error" : "email-help"}
                    required
                  />
                </div>
                {errors.email ? (
                  <p className="field-error" id="email-error" role="alert">
                    {errors.email}
                  </p>
                ) : (
                  <p className="field-help" id="email-help">
                    用于查询公开泄露索引与 Gravatar 公开资料。
                  </p>
                )}
              </div>

              <div className="option-block">
                <label className="toggle-line">
                  <input
                    type="checkbox"
                    checked={passwordEnabled}
                    onChange={(event) => {
                      setPasswordEnabled(event.target.checked);
                      if (!event.target.checked) {
                        setPassword("");
                        setShowPassword(false);
                        clearError("password");
                      }
                    }}
                  />
                  <span className="toggle-track" aria-hidden="true">
                    <span />
                  </span>
                  <span className="toggle-copy">
                    <strong>顺便检查待检测密码是否已泄露</strong>
                    <small>可选 · k-匿名查询，明文不离开本机</small>
                  </span>
                </label>

                {passwordEnabled && (
                  <div className="field nested-field">
                    <label htmlFor="check-password">待检测密码</label>
                    <div className={`input-wrap has-action ${errors.password ? "has-error" : ""}`}>
                      <KeyRound size={17} className="input-icon" aria-hidden="true" />
                      <input
                        ref={passwordRef}
                        id="check-password"
                        name="check-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="输入想检查的密码（不会被保存）"
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          clearError("password");
                        }}
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={errors.password ? "password-error" : "password-help"}
                      />
                      <button
                        type="button"
                        className="input-action"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "隐藏待检测密码" : "显示待检测密码"}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {errors.password ? (
                      <p className="field-error" id="password-error" role="alert">
                        {errors.password}
                      </p>
                    ) : (
                      <p className="field-help" id="password-help">
                        只发送 SHA-1 哈希前 5 位做匿名比对，结果不会写入报告，也不会发送给 AI。
                      </p>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                className={`advanced-toggle ${showAdvanced ? "is-open" : ""}`}
                aria-expanded={showAdvanced}
                aria-controls="advanced-options"
                onClick={() => setShowAdvanced((value) => !value)}
              >
                <span>更多选项（GitHub 用户名、数据源开关、HIBP Key）</span>
                <ChevronDown size={17} aria-hidden="true" />
              </button>

              {showAdvanced && (
                <div className="advanced-panel" id="advanced-options">
                  <div className="field">
                    <label htmlFor="github-usernames">
                      GitHub 用户名 <span className="label-optional">可选 · 最多 3 个</span>
                    </label>
                    <div className={`input-wrap ${errors.github ? "has-error" : ""}`}>
                      <ScanSearch size={17} className="input-icon" aria-hidden="true" />
                      <input
                        ref={githubRef}
                        id="github-usernames"
                        name="github-usernames"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="例如 octocat, torvalds"
                        value={githubInput}
                        onChange={(event) => {
                          setGithubInput(event.target.value);
                          clearError("github");
                        }}
                        aria-invalid={Boolean(errors.github)}
                        aria-describedby={errors.github ? "github-error" : "github-help"}
                      />
                    </div>
                    {errors.github ? (
                      <p className="field-error" id="github-error" role="alert">
                        {errors.github}
                      </p>
                    ) : (
                      <p className="field-help" id="github-help">
                        用逗号或空格分隔；只检查公开资料，报告中会打码展示。
                      </p>
                    )}
                  </div>

                  <div className="check-group">
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={checkGravatar}
                        onChange={(event) => setCheckGravatar(event.target.checked)}
                      />
                      <span>
                        <strong>检查 Gravatar 公开资料</strong>
                        <small>使用邮箱的 MD5 哈希查询是否存在公开头像/资料。</small>
                      </span>
                    </label>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={checkGithub}
                        onChange={(event) => setCheckGithub(event.target.checked)}
                      />
                      <span>
                        <strong>检查 GitHub 公开资料</strong>
                        <small>仅当填写了用户名时查询；使用未认证公共 API，可能受限流影响。</small>
                      </span>
                    </label>
                  </div>

                  <div className="field">
                    <label htmlFor="hibp-key">
                      HIBP API Key <span className="label-optional">可选</span>
                    </label>
                    <div className="input-wrap">
                      <KeyRound size={17} className="input-icon" aria-hidden="true" />
                      <input
                        id="hibp-key"
                        name="hibp-key"
                        type="password"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="留空则只使用免费数据源"
                        value={hibpKey}
                        onChange={(event) => setHibpKey(event.target.value)}
                        aria-describedby="hibp-key-help"
                      />
                    </div>
                    <p className="field-help" id="hibp-key-help">
                      {config?.hibpConfigured
                        ? "本机服务已配置 HIBP_API_KEY；这里填写则仅用于本次请求。"
                        : "仅发送到本机服务，不保存；也可在环境变量 HIBP_API_KEY 中配置。"}
                    </p>
                  </div>
                </div>
              )}

              <button type="submit" className="btn btn-primary scan-submit" disabled={unavailable}>
                <span className="btn-label">
                  <ScanSearch size={18} aria-hidden="true" />
                  开始体检
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <p className="form-privacy-note">
                <LockKeyhole size={14} aria-hidden="true" />
                所有查询由本机服务发出；密码不会写入报告，也不会发送给 AI。
              </p>
            </form>

            <div className="demo-strip">
              <div>
                <p className="demo-title">
                  <Sparkles size={15} aria-hidden="true" />
                  没有准备好输入？
                </p>
                <p className="demo-desc">先看一份虚构演示报告，了解完整界面与行动清单。</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void onDemo()}
                disabled={unavailable}
              >
                查看演示报告
              </button>
            </div>
          </section>
        </div>
      </section>

      <section className="section" id="capabilities" aria-labelledby="capabilities-title">
        <div className="section-heading">
          <p className="eyebrow">WHAT YOU GET</p>
          <h2 id="capabilities-title">不是再给你一份看不懂的泄露列表</h2>
          <p>从「发生了什么」到「今天先做什么」，一份报告只回答三个问题。</p>
        </div>
        <div className="capability-grid">
          <article className="capability-card glass-panel">
            <div className="capability-top">
              <span className="capability-icon">
                <ScanSearch size={22} aria-hidden="true" />
              </span>
              <span className="capability-index mono">01</span>
            </div>
            <h3>看见暴露</h3>
            <p>
              一个邮箱，汇总公开泄露索引、可选的 HIBP 结果，以及 Gravatar 与 GitHub
              公开痕迹。失败的数据源会如实标注，而不是假装没发生。
            </p>
          </article>
          <article className="capability-card glass-panel">
            <div className="capability-top">
              <span className="capability-icon capability-icon-blue">
                <ListChecks size={22} aria-hidden="true" />
              </span>
              <span className="capability-index mono">02</span>
            </div>
            <h3>知道先修什么</h3>
            <p>
              确定性规则计算风险指数，按优先级给出 Top 3 今日行动与 7
              天加固计划。每条都可执行、可勾选，而不是一句「请加强安全意识」。
            </p>
          </article>
          <article className="capability-card glass-panel">
            <div className="capability-top">
              <span className="capability-icon capability-icon-violet">
                <Sparkles size={22} aria-hidden="true" />
              </span>
              <span className="capability-index mono">03</span>
            </div>
            <h3>解释，而不是接管</h3>
            <p>
              可选的 DeepSeek 解读只接收打码邮箱与结构化风险摘要，不参与评分，也看不到原始邮箱、用户名、密码或证据原文。骗术雷达的 AI 解读还会剥离消息原文、证据片段与链接域名。
            </p>
          </article>
        </div>
      </section>

      <section className="section message-promo-section" aria-labelledby="home-scam-title">
        <div className="message-promo glass-panel">
          <div className="message-promo-copy">
            <p className="eyebrow">NEW · 骗术雷达 · v0.2</p>
            <h2 id="home-scam-title">可疑短信与链接，先看清楚再点。</h2>
            <p>
              把短信、聊天记录或邮件文字贴进来：确定性规则检查身份冒充、验证码、转账诱导、紧急施压和可疑域名；不点击、不访问链接，也不联网查手机号或账号。可选 AI 只读取脱敏后的结构化摘要。
            </p>
            <ul className="message-promo-points">
              <li>
                <CircleCheck size={16} aria-hidden="true" />
                纯字面规则，本地可解释
              </li>
              <li>
                <CircleCheck size={16} aria-hidden="true" />
                不访问链接、不查手机号
              </li>
              <li>
                <CircleCheck size={16} aria-hidden="true" />
                另有零网络请求的静态离线版
              </li>
            </ul>
          </div>
          <div className="message-promo-actions">
            <button type="button" className="btn btn-primary" onClick={onOpenScam}>
              <ScanSearch size={17} aria-hidden="true" />
              试试骗术雷达
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <span className="message-promo-note">
              <LockKeyhole size={14} aria-hidden="true" />
              默认不调用 AI，不保存消息原文
            </span>
          </div>
        </div>
      </section>

      <section className="section privacy-section" id="privacy" aria-labelledby="privacy-title">
        <div className="privacy-copy">
          <p className="eyebrow">PRIVACY BY ARCHITECTURE</p>
          <h2 id="privacy-title">数据留在本机，调用边界写在明面上。</h2>
          <p className="privacy-lead">
            安全工具本身不该成为新的信息收集器。暴露面雷达没有账号系统、没有云端存储、没有遥测脚本；Web
            界面只与本机服务通信。
          </p>
          <ul className="privacy-list">
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>无账号、无遥测。</strong>界面只连接本机 127.0.0.1 服务。
              </span>
            </li>
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>密码只做 k-匿名查询。</strong>仅把 SHA-1 哈希前 5 位发往 Pwned Passwords，明文不离开本机。
              </span>
            </li>
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>AI 默认关闭。</strong>只有你点击生成按钮，脱敏摘要才会发送到 DeepSeek。
              </span>
            </li>
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>第三方查询不可避免。</strong>泄露索引与公开资料查询需要向对应服务发送标识符或其哈希；我们明确列出，而不是声称「完全匿名」。
              </span>
            </li>
          </ul>
        </div>

        <div className="privacy-panel glass-panel">
          <div className="panel-heading">
            <h3>一次体检的数据流向</h3>
            <span className="pill pill-soft">透明度清单</span>
          </div>
          <ul className="flow-list">
            <li className="flow-row">
              <span className="flow-icon">
                <Mail size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>邮箱 → 公开查询服务</strong>
                <p>LeakCheck、XposedOrNot、可选 HIBP；查询 Gravatar 时只发送邮箱 MD5 哈希。</p>
              </div>
              <span className="flow-tag">第三方</span>
            </li>
            <li className="flow-row">
              <span className="flow-icon flow-icon-blue">
                <KeyRound size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>密码 → SHA-1 前缀</strong>
                <p>仅前 5 位发往 Pwned Passwords，返回的后缀在本机比对。</p>
              </div>
              <span className="flow-tag">k-匿名</span>
            </li>
            <li className="flow-row">
              <span className="flow-icon flow-icon-violet">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>脱敏摘要 → DeepSeek（可选）</strong>
                <p>仅在你点击生成后发送：打码邮箱与结构化风险摘要；不含原始邮箱、用户名、密码、消息原文与证据片段。</p>
              </div>
              <span className="flow-tag">手动触发</span>
            </li>
            <li className="flow-row">
              <span className="flow-icon flow-icon-green">
                <Database size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>报告 → 当前页面内存</strong>
                <p>不写入数据库或浏览器存储；刷新即清空，导出文件保存在你的电脑。</p>
              </div>
              <span className="flow-tag">仅本机</span>
            </li>
          </ul>
          <div className="honesty-note">
            <TriangleAlert size={17} aria-hidden="true" />
            <p>
              <strong>诚实说明：</strong>这是一份启发式自查，不是安全保证。已泄露的数据不会因此消失，但你可以降低被利用的风险。
            </p>
          </div>
          <p className="source-strip">
            当前数据源：LeakCheck · XposedOrNot · Have I Been Pwned（可选 Key）· Pwned Passwords · Gravatar · GitHub
          </p>
        </div>
      </section>
    </div>
  );
}
