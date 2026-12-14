import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ScanLine,
  FileText,
  BriefcaseBusiness,
  ArrowRight,
  Upload,
  WandSparkles,
  LockKeyhole,
  Check,
  Moon,
  Sun,
  UserRound,
  X,
  History,
  ChartNoAxesColumn,
  Download,
  Trash2,
  Sparkles,
  ArrowLeft,
  ChevronRight,
  ArrowLeftRight,
  LoaderCircle,
  FileCheck2,
} from "lucide-react";
import {
  LineChart,
  Line,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import "@fontsource-variable/inter";
import "./style.css";
import "./bold.css";

const sample = {
  resume: `Avery Rao  |  avery@example.org
Frontend Developer
Experience
2 years building web interfaces for retail teams.
• Built reusable React components and reduced page load time by 28%.
• Developed accessible dashboards with TypeScript and REST APIs.
Skills
JavaScript, React, HTML, CSS, Git, TypeScript
Education
Bachelor of Science in Computer Science`,
  job: `We are hiring a Frontend Developer with 2 years of experience building web interfaces. Build accessible dashboards and reusable React components. Our team uses TypeScript, JavaScript, HTML, CSS, Git, REST APIs and Jest. Experience with Docker and CI/CD preferred. A bachelor's degree in computer science is required.`,
  title: "Frontend Developer",
  company: "Northwind",
  label: "Example resume",
};
const blank = { resume: "", job: "", title: "", company: "", label: "" };
type Draft = typeof blank;
type Result = Draft & {
  score: number;
  id?: number;
  date: string;
  matched: string[];
  missing: string[];
  keywords: string[];
  tips: string[];
  parts: { label: string; score: number; weight: number; note: string }[];
};
type Account = { name: string; email: string; token?: string; code?: string };
const title = (r: Result) => r.title || "Untitled position";
async function api(path: string, data?: any, method?: string) {
  const token = sessionStorage.getItem("token"),
    multi = data instanceof FormData;
  const res = await fetch("/api/" + path, {
    method: method || (data ? "POST" : "GET"),
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(multi ? {} : { "Content-Type": "application/json" }),
    },
    body: multi ? data : JSON.stringify(data),
  });
  if (!res.ok) {
    const err = (await res.json()).detail;
    throw Error(
      typeof err === "string"
        ? err
        : err?.[0]?.loc?.at(-1) + " — " + err?.[0]?.msg,
    );
  }
  return path === "report" ? res.blob() : res.json();
}
function App() {
  const [draft, setDraft] = useState(blank),
    [page, setPage] = useState("Checker"),
    [user, setUser] = useState<Account | null>(null),
    [modal, setModal] = useState(""),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [result, setResult] = useState<Result | null>(null),
    [history, setHistory] = useState<Result[]>([]),
    [compare, setCompare] = useState<Result | null>(null),
    [second, setSecond] = useState(""),
    [tab, setTab] = useState("Upload file"),
    [dark, setDark] = useState(localStorage.theme === "dark"),
    [save, setSave] = useState(false),
    [query, setQuery] = useState(""),
    [advice, setAdvice] = useState(""),
    [task, setTask] = useState("Review");
  const upload = useRef<HTMLInputElement>(null);
  const edit = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  function go(p: string) {
    setPage(p);
    setModal("");
    setError("");
    window.scrollTo(0, 0);
  }
  function open(p: string) {
    setModal(p);
    setError("");
  }
  function reset() {
    sessionStorage.removeItem("token");
    setUser(null);
    setHistory([]);
    setResult(null);
    setCompare(null);
    setDraft(blank);
    setSecond("");
    setSave(false);
    setAdvice("");
    setCode("");
    setTab("Upload file");
    setQuery("");
    go("Checker");
  }
  async function work(name: string, job: () => Promise<void>) {
    if (busy) return;
    setBusy(name);
    setError("");
    try {
      await job();
    } catch (e: any) {
      if (e.message.includes("Session expired")) {
        reset();
      }
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function refresh() {
    setHistory(await api("history"));
  }
  useEffect(() => {
    if (sessionStorage.token)
      work("Session", async () => {
        setUser(await api("me"));
        await refresh();
      });
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  function display(r: Result) {
    setResult(r);
    setCompare(null);
    setSecond("");
    setAdvice("");
    go("Results");
  }
  async function load(file?: File, other = false) {
    if (!file) return;
    await work("Reading file", async () => {
      if (file.size > 5242880) throw Error("Choose a file under 5 MB.");
      const form = new FormData();
      form.append("file", file);
      const data = await api("upload", form);
      if (other) {
        setSecond(data.text);
        setCompare(null);
      } else {
        edit({ resume: data.text, label: file.name });
        setTab("Paste text");
      }
    });
  }
  function scan() {
    work("Analyzing", async () => {
      const r = await api("analyze", { ...draft, save: !!user && save });
      display(r);
      if (r.id) await refresh();
    });
  }
  function auth(form: FormData) {
    work("Account", async () => {
      const data = Object.fromEntries(form);
      const a: Account = await api(
        modal === "Settings"
          ? "account/update"
          : modal === "Delete account"
            ? "account/delete"
            : "auth/" +
              (
                {
                  "Sign in": "login",
                  "Create account": "register",
                  "Reset password": "reset",
                } as any
              )[modal],
        data,
      );
      if (!a.token) {
        reset();
        return;
      }
      sessionStorage.token = a.token;
      setUser({ email: a.email, name: a.name });
      setCode(a.code || "");
      open(a.code ? "Recovery code" : "");
      await refresh();
    });
  }
  function tags(items: string[], bad = false) {
    return (
      <div className={"tags " + (bad ? "warn" : "")}>
        {items.length ? (
          items.map((x) => <span key={x}>{x}</span>)
        ) : (
          <small>None identified</small>
        )}
      </div>
    );
  }
  function summary(r: Result) {
    return (
      <section className="card">
        <div className="row">
          <div
            className="ring"
            style={{
              background:
                "conic-gradient(var(--green) " + r.score + "%,var(--line) 0)",
            }}
          >
            <b>{r.score}%</b>
          </div>
          <div>
            <small>Estimated match</small>
            <h2>{title(r)}</h2>
            <p>{[r.company, r.label].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        {r.parts.map((p) => (
          <div key={p.label} className="part">
            <div className="between">
              <b>{p.label}</b>
              <b>{p.score}%</b>
            </div>
            <div className="bar">
              <i style={{ width: p.score + "%" }} />
            </div>
            <small>
              {p.note} Weight {p.weight}.
            </small>
          </div>
        ))}
        <p>
          Only applicable weights count. This estimate cannot predict an
          employer’s decision.
        </p>
      </section>
    );
  }
  function gaps(r: Result) {
    return (
      <>
        <h3>Matched skills · {r.matched.length}</h3>
        {tags(r.matched)}
        <h3>Skills to verify · {r.missing.length}</h3>
        {tags(r.missing, true)}
        <h3>Other terms to review</h3>
        {tags(r.keywords, true)}
      </>
    );
  }
  const nav = [
    ["Checker", ScanLine],
    ["History", History],
    ["Analytics", ChartNoAxesColumn],
  ] as const;
  const r = result;
  return (
    <>
      <header>
        <div className="wrap between">
          <button className="brand" onClick={() => go("Checker")}>
            <span>
              <FileCheck2 size={23} />
            </span>
            ResumeFit <em>AI</em>
          </button>
          <nav>
            {nav.map(([n, I]) => (
              <button
                key={n}
                className={
                  page === n || (n === "Checker" && page === "Results")
                    ? "active"
                    : ""
                }
                onClick={() => go(n)}
              >
                <I />
                {n}
              </button>
            ))}
          </nav>
          <div className="row">
            <button aria-label="Toggle theme" onClick={() => setDark(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="outline"
              onClick={() => open(user ? "Settings" : "Sign in")}
            >
              <UserRound />
              {user?.name.split(" ")[0] || "Sign in"}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {page === "Checker" && (
          <>
            <div className="hero between">
              <div>
                <h1>
                  Land your next
                  <br />
                  interview.
                </h1>
                <p>
                  Check your resume against any job description. Get a match
                  score, spot missing skills, and see what to improve.
                </p>
                <button
                  className="primary heroBtn"
                  onClick={() => {
                    if (draft.resume.trim() && draft.job.trim()) scan();
                    else if (!draft.resume.trim() && tab === "Upload file")
                      upload.current?.click();
                    else
                      document
                        .querySelector<HTMLTextAreaElement>(
                          draft.resume.trim()
                            ? 'textarea[aria-label="Job description"]'
                            : 'textarea[aria-label="Resume text"]',
                        )
                        ?.focus();
                  }}
                >
                  Analyze your resume <ArrowRight />
                </button>
              </div>
              <img className="art" src="/mascot.svg" alt="" />
            </div>
            <div className="grid">
              <section className="card input">
                <div className="between">
                  <h2>
                    <span className="ico">
                      <FileText />
                    </span>
                    Your resume
                  </h2>
                  <div className="switch">
                    {["Upload file", "Paste text"].map((t) => (
                      <button
                        key={t}
                        className={tab === t ? "selected" : ""}
                        onClick={() => setTab(t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  hidden
                  type="file"
                  accept=".pdf,.docx"
                  ref={upload}
                  onChange={(e) => {
                    load(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {tab === "Upload file" ? (
                  <div
                    className="drop"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      load(e.dataTransfer.files[0]);
                    }}
                  >
                    <div className="cloud">
                      <Upload />
                    </div>
                    <h3>
                      {draft.resume
                        ? draft.label || "Pasted resume"
                        : "Drop your resume here"}
                    </h3>
                    <small>PDF or DOCX · Up to 5 MB</small>
                    <button
                      className="outline"
                      onClick={() => upload.current?.click()}
                    >
                      {draft.resume ? "Replace file" : "Browse files"}
                    </button>
                    {draft.resume && (
                      <button onClick={() => setTab("Paste text")}>
                        Preview text
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <textarea
                      aria-label="Resume text"
                      maxLength={60000}
                      placeholder="Paste your resume text here…"
                      value={draft.resume}
                      onChange={(e) =>
                        edit({ resume: e.target.value, label: "" })
                      }
                    />
                    <div className="between">
                      <small>{draft.label || "Resume text"}</small>
                      <button onClick={() => edit({ resume: "", label: "" })}>
                        Clear
                      </button>
                    </div>
                  </>
                )}
              </section>
              <section className="card input">
                <div className="between">
                  <h2>
                    <span className="ico lilac">
                      <BriefcaseBusiness />
                    </span>
                    Job description
                  </h2>
                  <button
                    className="link"
                    onClick={() => {
                      if (
                        (draft.job || draft.resume) &&
                        !confirm("Replace both inputs with the example?")
                      )
                        return;
                      setDraft(sample);
                      setTab("Paste text");
                      setError("");
                    }}
                  >
                    <WandSparkles />
                    Try example
                  </button>
                </div>
                <div className="row fields">
                  <label>
                    Job title
                    <input
                      aria-label="Job title"
                      maxLength={120}
                      placeholder="e.g., Product Manager"
                      value={draft.title}
                      onChange={(e) => edit({ title: e.target.value })}
                    />
                  </label>
                  <label>
                    Company
                    <input
                      aria-label="Company"
                      maxLength={120}
                      placeholder="e.g., OpenAI"
                      value={draft.company}
                      onChange={(e) => edit({ company: e.target.value })}
                    />
                  </label>
                </div>
                <div className="area">
                  <textarea
                    aria-label="Job description"
                    placeholder="Paste the job description here…"
                    maxLength={25000}
                    value={draft.job}
                    onChange={(e) => edit({ job: e.target.value })}
                  />
                  <div className="between">
                    <small>
                      {draft.job.trim()
                        ? draft.job.trim().split(/\s+/).length
                        : 0}{" "}
                      words
                    </small>
                    <button onClick={() => edit({ job: "" })}>Clear</button>
                  </div>
                </div>
              </section>
            </div>
            <div className="actions between">
              <div>
                {user ? (
                  <label>
                    <input
                      type="checkbox"
                      checked={save}
                      onChange={(e) => setSave(e.target.checked)}
                    />{" "}
                    Save full resume, job and report to history
                  </label>
                ) : (
                  <small className="row">
                    <LockKeyhole />
                    Guest scans aren’t saved
                  </small>
                )}
              </div>
              <button className="primary big" disabled={!!busy} onClick={scan}>
                Analyze resume <ArrowRight />
              </button>
            </div>
          </>
        )}
        {page === "Results" && r && (
          <>
            <div className="toolbar between">
              <button
                onClick={() => {
                  setDraft(r);
                  setTab("Paste text");
                  go("Checker");
                }}
              >
                <ArrowLeft />
                Edit inputs
              </button>
              <div className="row">
                {!r.id && (
                  <button
                    className="outline"
                    onClick={() =>
                      user
                        ? work("Saving", async () => {
                            if (
                              confirm(
                                "Save full resume text, job description and analysis to your account?",
                              )
                            ) {
                              setResult(
                                await api("analyze", { ...r, save: true }),
                              );
                              await refresh();
                            }
                          })
                        : open("Sign in")
                    }
                  >
                    {user ? "Save report" : "Sign in to save"}
                  </button>
                )}
                <button
                  className="primary"
                  onClick={() =>
                    work("Preparing PDF", async () => {
                      const link = document.createElement("a");
                      link.href = URL.createObjectURL(await api("report", r));
                      link.download = "ResumeFit.pdf";
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
                    })
                  }
                >
                  <Download />
                  PDF report
                </button>
              </div>
            </div>
            <div className="grid">
              {summary(r)}
              <section className="card">
                <h2>
                  <ScanLine />
                  Match details
                </h2>
                {gaps(r)}
                <hr />
                <h2>Next steps</h2>
                {r.tips.map((t) => (
                  <p className="row tip" key={t}>
                    <Check />
                    {t}
                  </p>
                ))}
              </section>
            </div>
            <div className="grid lower">
              <section className="card">
                <h2>
                  <ArrowLeftRight />
                  Compare another resume
                </h2>
                <p>Check a second version against the same job.</p>
                <input
                  aria-label="Second resume"
                  type="file"
                  accept=".pdf,.docx"
                  onChange={(e) => load(e.target.files?.[0], true)}
                />
                <textarea
                  placeholder="Or paste a second version…"
                  value={second}
                  onChange={(e) => {
                    setSecond(e.target.value);
                    setCompare(null);
                  }}
                />
                <button
                  className="outline"
                  onClick={() =>
                    work("Comparing", async () =>
                      setCompare(
                        await api("analyze", {
                          ...r,
                          resume: second,
                          save: false,
                          label: "Version B",
                        }),
                      ),
                    )
                  }
                >
                  Compare versions
                </button>
                {compare && (
                  <>
                    <h3>
                      {r.score}% → {compare.score}% (
                      {compare.score - r.score > 0 ? "+" : ""}
                      {compare.score - r.score} points)
                    </h3>
                    {compare.parts.map((p) => (
                      <p key={p.label}>
                        {p.label} ·{" "}
                        {r.parts.find((x) => x.label === p.label)?.score}% →{" "}
                        {p.score}%
                      </p>
                    ))}
                    {gaps(compare)}
                  </>
                )}
              </section>
              <section className="card">
                <h2>
                  <Sparkles />
                  AI assistant
                </h2>
                <p>
                  Optional Gemini suggestions require a configured server key.
                  Check each claim before using it.
                </p>
                {user ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      work("Generating", async () =>
                        setAdvice(
                          (
                            await api("advice", {
                              ...r,
                              task,
                              bullet: f.get("bullet") || "",
                              consent: true,
                            })
                          ).text,
                        ),
                      );
                    }}
                  >
                    <select
                      value={task}
                      onChange={(e) => {
                        setTask(e.target.value);
                        setAdvice("");
                      }}
                    >
                      <option value="Review">Review resume</option>
                      <option value="Summary">
                        Write professional summary
                      </option>
                      <option value="Rewrite">Rewrite a bullet</option>
                    </select>
                    {task === "Rewrite" && (
                      <textarea
                        name="bullet"
                        required
                        maxLength={1500}
                        placeholder="Paste your original bullet…"
                      />
                    )}
                    <label>
                      <input type="checkbox" required /> I agree to send my
                      resume text, job description and any bullet to Google
                      Gemini for this request.
                    </label>
                    <button className="primary">Generate suggestions</button>
                    {advice && (
                      <p style={{ whiteSpace: "pre-wrap" }}>{advice}</p>
                    )}
                  </form>
                ) : (
                  <button className="outline" onClick={() => open("Sign in")}>
                    Sign in for AI assistance
                  </button>
                )}
              </section>
            </div>
          </>
        )}
        {["History", "Analytics"].includes(page) && (
          <>
            <h1>{page}</h1>
            {!user || !history.length ? (
              <section className="card empty">
                <History />
                <h2>
                  {user
                    ? "No saved reports yet"
                    : "Sign in to see your reports"}
                </h2>
                <p>Save a scan to track your scores across applications.</p>
                <button
                  className="primary"
                  onClick={() => (user ? go("Checker") : open("Sign in"))}
                >
                  {user ? "Check resume" : "Sign in"}
                </button>
              </section>
            ) : (
              <>
                {page === "Analytics" && (
                  <section className="card">
                    <div className="stats">
                      {[
                        ["Saved scans", history.length],
                        [
                          "Average match",
                          Math.round(
                            history.reduce((sum, x) => sum + x.score, 0) /
                              history.length,
                          ) + "%",
                        ],
                        [
                          "Best match",
                          Math.max(...history.map((x) => x.score)) + "%",
                        ],
                      ].map(([label, val]) => (
                        <div key={label}>
                          <small>{label}</small>
                          <h2>{val}</h2>
                        </div>
                      ))}
                    </div>
                    <h3>Match scores by scan</h3>
                    <ResponsiveContainer width="100%" height={270}>
                      <LineChart
                        data={[...history]
                          .reverse()
                          .map((x, i) => ({ scan: i + 1, score: x.score }))}
                      >
                        <CartesianGrid vertical={false} stroke="#92bcb633" />
                        <XAxis dataKey="scan" />
                        <YAxis domain={[0, 100]} />
                        <Tooltip contentStyle={{ color: "#164838" }} />
                        <Line
                          type="linear"
                          dataKey="score"
                          stroke="#0ca77c"
                          strokeWidth={3}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </section>
                )}
                <section className="card lower">
                  <input
                    placeholder="Search title or company"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {history
                    .filter((x) =>
                      (title(x) + " " + x.company)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((x) => (
                      <div className="between entry" key={x.id}>
                        <button onClick={() => display(x)}>
                          <em>{x.score}%</em>
                          <span>
                            {title(x)} · {x.company}
                            <br />
                            <small>{new Date(x.date).toLocaleString()}</small>
                          </span>
                          <ChevronRight />
                        </button>
                        <button
                          aria-label="Delete scan"
                          onClick={() =>
                            work("Deleting", async () => {
                              if (
                                confirm(
                                  "Permanently delete this analysis and stored inputs?",
                                )
                              ) {
                                await api(
                                  "history/" + x.id,
                                  undefined,
                                  "DELETE",
                                );
                                await refresh();
                                if (r?.id === x.id) {
                                  setResult(null);
                                  setDraft(blank);
                                }
                              }
                            })
                          }
                        >
                          <Trash2 />
                        </button>
                      </div>
                    ))}
                </section>
              </>
            )}
          </>
        )}
      </main>
      {modal && (
        <div className="overlay">
          <section className="card dialog" role="dialog" aria-label={modal}>
            <div className="between">
              <h2>{modal}</h2>
              <button aria-label="Close" onClick={() => open("")}>
                <X />
              </button>
            </div>
            {modal === "Recovery code" ? (
              <>
                <p>
                  Keep this one-time password reset code somewhere safe. It
                  won’t be shown again.
                </p>
                <code>{code}</code>
                <button
                  className="primary"
                  onClick={() => {
                    setCode("");
                    open("");
                  }}
                >
                  Done
                </button>
              </>
            ) : (
              <form
                key={modal}
                onSubmit={(e) => {
                  e.preventDefault();
                  auth(new FormData(e.currentTarget));
                }}
              >
                {modal === "Delete account" && (
                  <p>
                    This permanently removes your account and all saved scans.
                    Confirm with your password.
                  </p>
                )}
                {["Create account", "Settings"].includes(modal) && (
                  <input
                    name="name"
                    required
                    maxLength={100}
                    defaultValue={user?.name}
                    placeholder="Full name"
                  />
                )}
                {!user ? (
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="Email address"
                  />
                ) : (
                  <small>{user.email}</small>
                )}
                {modal === "Reset password" && (
                  <input name="code" required placeholder="Recovery code" />
                )}
                <input
                  name="password"
                  required
                  minLength={8}
                  maxLength={128}
                  type="password"
                  placeholder={
                    modal === "Reset password"
                      ? "New password (8+ characters)"
                      : "Password (8+ characters)"
                  }
                />
                {modal === "Settings" && (
                  <input
                    name="newPassword"
                    minLength={8}
                    maxLength={128}
                    type="password"
                    placeholder="New password (optional)"
                  />
                )}
                <button className="primary" disabled={!!busy}>
                  {modal === "Settings" ? "Save changes" : modal}
                </button>
              </form>
            )}
            <div className="between">
              {modal === "Settings" ? (
                <>
                  <button onClick={reset}>Sign out</button>
                  <button
                    className="danger"
                    onClick={() => open("Delete account")}
                  >
                    Delete account
                  </button>
                </>
              ) : modal === "Sign in" ? (
                <>
                  <button onClick={() => open("Reset password")}>
                    Forgot password?
                  </button>
                  <button
                    className="link"
                    onClick={() => open("Create account")}
                  >
                    Create account
                  </button>
                </>
              ) : (
                !user && (
                  <button onClick={() => open("Sign in")}>
                    Back to sign in
                  </button>
                )
              )}
            </div>
          </section>
        </div>
      )}
      {(error || busy) && (
        <div role="status" className="toast row">
          {busy ? (
            <>
              <LoaderCircle className="spin" />
              {busy}…
            </>
          ) : (
            <>
              {error}
              <button onClick={() => setError("")}>
                <X />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
