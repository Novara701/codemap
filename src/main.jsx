import React, { useState, useMemo, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { get, set, del, keys } from "idb-keyval";
import {
  Network,
  GitBranch,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Folder,
  FolderOpen,
  FileText,
  Atom,
  FileCode2,
  FileJson,
  Search,
  Plus,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsDownUp,
  ChevronsUpDown,
  Workflow,
  GitFork,
  Route,
  Waypoints,
  Code2,
  Layers,
  ScanSearch,
  CircleHelp,
  RefreshCw,
  UploadCloud,
  FileArchive,
  LockKeyhole,
  X,
  Check,
  Trash2,
  Clock3,
  BookOpen,
  Braces,
  Blocks,
  Menu,
  MessageSquareCode,
  CornerDownLeft,
  Command,
  Box,
  BrainCircuit,
  LoaderCircle,
  ChartNoAxesColumn,
  Share2,
  GitPullRequest,
  TriangleAlert,
  FileBox,
  FolderTree,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import { sample } from "./sample";
import { analyze, lang } from "./analysis";
import { download, github } from "./imports";
import { Diagram } from "./Map";
import { Inspector, Code, Explore, Assistant } from "./Views";
import "./style.css";

const views = [
  "Architecture",
  "Code explorer",
  "Dependencies",
  "Execution flow",
  "Change impact",
];
const icons = [Network, Code2, BoxesIcon, Route, ScanSearch];
function BoxesIcon(p) {
  return <Blocks {...p} />;
}
function GH() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.8-.25.8-.56v-2.17c-3.24.7-3.92-1.38-3.92-1.38-.53-1.35-1.29-1.7-1.29-1.7-1.06-.73.08-.72.08-.72 1.17.08 1.79 1.2 1.79 1.2 1.04 1.8 2.74 1.28 3.41.98.1-.75.4-1.27.74-1.56-2.58-.3-5.3-1.3-5.3-5.77 0-1.27.46-2.31 1.2-3.12-.12-.3-.52-1.49.12-3.08 0 0 .98-.32 3.2 1.19a11 11 0 0 1 5.83 0c2.22-1.51 3.2-1.19 3.2-1.19.64 1.59.24 2.78.12 3.08.75.81 1.2 1.85 1.2 3.12 0 4.48-2.73 5.47-5.32 5.76.42.36.79 1.07.79 2.16v3.2c0 .31.2.67.8.56A11.6 11.6 0 0 0 12 .7Z" />
    </svg>
  );
}
function FileIcon({ name }) {
  return /[jt]sx$/.test(name) ? (
    <Atom size={16} color="#009ecc" />
  ) : /\.ts$/.test(name) ? (
    <b className="ts">TS</b>
  ) : /\.js$/.test(name) ? (
    <b className="ts js">JS</b>
  ) : name.endsWith("json") ? (
    <Braces size={15} color="#d89111" />
  ) : name.endsWith("md") ? (
    <BookOpen size={15} color="#4174bf" />
  ) : (
    <FileCode2 size={15} color="#718096" />
  );
}
function Tree({ graph, current, code }) {
  const [open, expand] = useState(["src", "src/components"]);
  const tree = useMemo(() => {
    const root = new Map();
    for (const f of graph.list) {
      let d = root;
      f.path.split("/").forEach((name, i, parts) => {
        if (i === parts.length - 1) d.set(name, f);
        else {
          if (!d.has(name)) d.set(name, new Map());
          d = d.get(name);
        }
      });
    }
    return root;
  }, [graph]);
  useEffect(() => {
    if (!current) return;
    const parts = current.split("/");
    expand((prev) => [
      ...new Set([
        ...prev,
        ...parts.slice(1).map((_, i) => parts.slice(0, i + 1).join("/")),
      ]),
    ]);
  }, [current]);
  const draw = (d, p = "", level = 0) =>
    [...d]
      .sort(
        (a, b) =>
          Number(b[1] instanceof Map) - Number(a[1] instanceof Map) ||
          a[0].localeCompare(b[0]),
      )
      .map(([name, item]) => {
        const path = p + name,
          dir = item instanceof Map,
          active = open.includes(path);
        return (
          <React.Fragment key={name}>
            <button
              style={{ paddingLeft: (dir ? 10 : 31) + level * 15 }}
              className={"file " + (current === path ? "on" : "")}
              onClick={() =>
                dir
                  ? expand(
                      active ? open.filter((k) => k !== path) : [...open, path],
                    )
                  : code(item)
              }
              title={path}
            >
              {dir ? (
                <>
                  {active ? (
                    <ChevronDown size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                  {active ? <FolderOpen /> : <Folder />}
                </>
              ) : (
                <FileIcon name={name} />
              )}
              <span>{name}</span>
            </button>
            {dir && active && draw(item, path + "/", level + 1)}
          </React.Fragment>
        );
      });
  return (
    <>
      <div className="secname">
        Files
        <button
          title={open.length ? "Collapse folders" : "Expand folders"}
          onClick={() =>
            expand(
              open.length
                ? []
                : graph.list.flatMap((f) =>
                    f.path
                      .split("/")
                      .slice(1)
                      .map((_, i) =>
                        f.path
                          .split("/")
                          .slice(0, i + 1)
                          .join("/"),
                      ),
                  ),
            )
          }
        >
          {open.length ? (
            <ChevronsDownUp size={16} />
          ) : (
            <ChevronsUpDown size={16} />
          )}
        </button>
      </div>
      <div className="tree">{draw(tree)}</div>
    </>
  );
}
function Dialog({ title, close, children, wide = false }) {
  return (
    <div
      className="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={"modal " + (wide ? "wide" : "")}
      >
        <div className="modal-title">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
function SearchBox({ graph, locate, close }) {
  const [term, query] = useState(""),
    [index, highlight] = useState(0);
  const results = useMemo(() => {
    const items = [];
    for (const f of graph.list) {
      const add = (name, kind, line = 1) => {
        if ((name + " " + f.path).toLowerCase().includes(term.toLowerCase()))
          items.push({ f, name, line, kind });
      };
      add(f.file, "File");
      if (term) {
        for (const s of [...f.symbols, ...f.routes, ...f.operations])
          add(s.name, s.kind || "Endpoint", s.line);
        for (const i of f.imports)
          if (i.package) add(i.package, "Dependency", i.line);
        for (const d of f.dependencies || []) add(d, "Package");
      }
    }
    return items
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(term.toLowerCase())) -
          Number(a.name.toLowerCase().startsWith(term.toLowerCase())),
      )
      .slice(0, 80);
  }, [graph, term]);
  const jump = (r) => {
    if (r) locate(r.f, r.line);
  };
  return (
    <Dialog title="Search repository" close={close} wide>
      <div className="field">
        <Search size={17} />
        <input
          autoFocus
          placeholder="Files, functions, classes, endpoints, packages…"
          value={term}
          onChange={(e) => {
            query(e.target.value);
            highlight(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") jump(results[index]);
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              const i = Math.max(
                0,
                Math.min(
                  results.length - 1,
                  index + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              highlight(i);
              document
                .getElementById("sr" + i)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </div>
      <div className="result-list">
        {results.map((r, i) => (
          <button
            id={"sr" + i}
            key={i}
            className={i === index ? "on" : ""}
            onClick={() => jump(r)}
            onMouseMove={() => highlight(i)}
          >
            <FileIcon name={r.f.file} />
            <div>
              <strong>{r.name}</strong>
              <small>
                {r.f.path} · L{r.line}
              </small>
            </div>
            <small>{r.kind}</small>
          </button>
        ))}
        {!results.length && <p>No matching files or symbols.</p>}
      </div>
    </Dialog>
  );
}
function ImportDialog({ close, run, token, storage, remember }) {
  const [tab, choose] = useState("GitHub"),
    [url, change] = useState(""),
    [key, enter] = useState(token.current),
    [account, connect] = useState(null),
    [err, error] = useState(""),
    [loading, load] = useState(false),
    [page, more] = useState(1);
  async function list(n = 1) {
    error("");
    load(true);
    try {
      const user = await github("user", key),
        repos = await github(
          "user/repos?sort=updated&per_page=50&page=" + n,
          key,
        );
      token.current = key;
      connect({ user, repos });
      more(n);
    } catch (e) {
      error(e.message);
    } finally {
      load(false);
    }
  }
  function upload(file) {
    if (!file) return;
    if (file.size > 40 * 1024 * 1024)
      return error("ZIP files must be 40 MB or smaller.");
    run({ file, name: file.name.replace(/\.zip$/i, ""), branch: "ZIP" });
  }
  return (
    <Dialog title="Import repository" close={close}>
      <div className="tabs">
        {["GitHub", "Upload ZIP"].map((s) => (
          <button
            key={s}
            className={tab === s ? "on" : ""}
            onClick={() => {
              choose(s);
              error("");
            }}
          >
            {s === "GitHub" ? <GH /> : <FileArchive size={17} />}
            {s}
          </button>
        ))}
      </div>
      {tab === "GitHub" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            token.current = key;
            run({ name: url, github: true });
          }}
        >
          <label>GitHub repository URL</label>
          <input
            required
            autoFocus
            placeholder="https://github.com/owner/repository"
            value={url}
            onChange={(e) => change(e.target.value)}
          />
          <details open={!!account || undefined}>
            <summary>Connect GitHub or access private repositories</summary>
            <p>
              Use a fine-grained token with read-only Contents access for
              selected repositories. It is sent directly to GitHub and kept in
              memory until this tab closes.
            </p>
            <input
              type="password"
              autoComplete="off"
              placeholder="GitHub access token"
              value={key}
              onChange={(e) => {
                enter(e.target.value);
                connect(null);
              }}
            />
            <button
              className="outline"
              disabled={!key || loading}
              type="button"
              onClick={() => list()}
            >
              {loading
                ? "Connecting…"
                : account
                  ? "Connected as " + account.user.login
                  : "Connect GitHub"}
            </button>
            {account && (
              <>
                <div className="repo-list">
                  {account.repos.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      className={url === r.full_name ? "on" : ""}
                      onClick={() => change(r.full_name)}
                    >
                      {r.private ? <LockKeyhole size={14} /> : <GH />}
                      {r.full_name}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => list(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={account.repos.length < 50}
                    onClick={() => list(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </details>
          <button className="primary block" disabled={!url}>
            Import and analyze
          </button>
        </form>
      ) : (
        <label
          className="upload"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            upload(e.dataTransfer.files[0]);
          }}
        >
          <UploadCloud size={32} />
          Drop a ZIP here or click to browse
          <input
            type="file"
            hidden
            accept=".zip"
            onChange={(e) => upload(e.target.files[0])}
          />
        </label>
      )}
      <p>
        Up to 800 source files, 1 MB per file and 15 MB total. Analysis runs in
        your browser.
      </p>
      <label className="row">
        <input
          type="checkbox"
          checked={storage}
          onChange={(e) => remember(e.target.checked)}
        />
        Save this project in this browser
      </label>
      {err && <p className="error">{err}</p>}
    </Dialog>
  );
}
function App() {
  const [repo, save] = useState(sample),
    [graph, update] = useState(() => analyze(sample.files)),
    [view, go] = useState(0),
    [file, choose] = useState(""),
    [line, jump] = useState(1),
    [modal, show] = useState(""),
    [focus, mark] = useState(""),
    [panel, inspect] = useState(""),
    [full, maximize] = useState(false),
    [side, toggle] = useState(innerWidth > 820),
    [busy, status] = useState(""),
    [error, fail] = useState(""),
    [history, historySet] = useState([]),
    [storage, remember] = useState(true),
    [stamp, time] = useState(Date.now()),
    [now, tick] = useState(Date.now()),
    [version, bump] = useState(0);
  const token = useRef(""),
    job = useRef(null);
  const current = graph.by.get(file) || graph.list[0];
  const refreshHistory = () =>
    keys()
      .then((k) =>
        historySet(
          k.filter((s) => String(s).startsWith("map:")).map((s) => s.slice(4)),
        ),
      )
      .catch(() => {});
  useEffect(() => {
    const mq = matchMedia("(max-width: 820px)");
    const change = (e) => toggle(!e.matches);
    mq.addEventListener("change", change);
    return () => mq.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    refreshHistory();
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const close = () => show("");
  function navigate(v) {
    go(v);
    close();
    inspect("");
    maximize(false);
    if (innerWidth <= 820) toggle(false);
  }
  function select(f, l = 1) {
    mark(f.path);
    choose(f.path);
    jump(l);
    inspect("inspect");
    close();
    if (innerWidth <= 820) toggle(false);
  }
  function code(f, l = 1) {
    choose(f.path);
    jump(l);
    mark(f.path);
    navigate(1);
  }
  function locate(f, l = 1) {
    mark(f.path);
    if (view === 0) select(f, l);
    else code(f, l);
  }
  function map(f) {
    choose(f.path);
    mark(f.path);
    navigate(0);
  }
  function cancel() {
    job.current?.abort();
    job.current = null;
    status("");
  }
  async function run(data, reload = false) {
    cancel();
    close();
    fail("");
    status("Analyzing repository…");
    const controller = new AbortController();
    job.current = controller;
    try {
      let next = { ...data };
      if (data.github && (!data.files || reload))
        next = await download(
          data.name,
          token.current,
          (s) => {
            if (!controller.signal.aborted) status(s);
          },
          controller.signal,
        );
      if (controller.signal.aborted) return;
      const bytes = data.file
        ? new Uint8Array(await data.file.arrayBuffer())
        : null;
      delete next.file;
      const result = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL("./worker.js", import.meta.url), {
          type: "module",
        });
        const stop = () => {
          worker.terminate();
          reject(Error("Analysis canceled."));
        };
        const timer = setTimeout(stop, 30000);
        controller.signal.addEventListener("abort", stop);
        worker.onmessage = ({ data }) => {
          clearTimeout(timer);
          worker.terminate();
          data.error ? reject(Error(data.error)) : resolve(data);
        };
        worker.onerror = () => {
          clearTimeout(timer);
          worker.terminate();
          reject(Error("Unable to read the source files."));
        };
        worker.postMessage({ bytes, files: next.files });
      });
      if (controller.signal.aborted) return;
      next.files = result.files;
      save(next);
      update(result.graph);
      time(Date.now());
      tick(Date.now());
      navigate(0);
      choose("");
      mark("");
      bump((v) => v + 1);
      if (!next.sample && storage)
        try {
          await set("map:" + next.name, next);
          refreshHistory();
        } catch {
          fail("Analyzed successfully, but local storage was unavailable.");
        }
    } catch (e) {
      if (!controller.signal.aborted) fail(e.message);
    } finally {
      if (job.current === controller) {
        job.current = null;
        status("");
      }
    }
  }
  useEffect(() => {
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show("search");
      }
      if (e.key === "Escape") {
        if (busy) cancel();
        else if (modal) close();
        else if (panel) {
          inspect("");
          mark("");
        } else maximize(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal, panel, busy]);
  const minutes = Math.max(0, Math.floor((now - stamp) / 60000));
  const dismiss = () => {
    inspect("");
    mark("");
  };
  const common = {
    graph,
    current,
    line,
    code,
    select,
    map,
    navigate,
    ask: () => inspect("ai"),
    dismiss,
  };
  const repoName = repo.name.split("/");
  return (
    <main
      className={(side ? "sidebar-open " : "") + (full ? "fullscreen" : "")}
    >
      <header>
        <div className="brand">
          <img src="/logo.svg" />
          Codemap
        </div>
        <button
          className="mobile-menu"
          aria-label="Open workspace"
          onClick={() => toggle(!side)}
        >
          <Menu />
        </button>
        <button className="repo" onClick={() => show("repos")}>
          {repo.github || repo.sample ? <GH /> : <FileArchive size={18} />}
          <span>
            {repoName.length > 1 && (
              <>
                {repoName[0]} <em>/</em>{" "}
              </>
            )}
            <b>{repoName.at(-1)}</b>
          </span>
          <ChevronDown size={15} />
        </button>
        <span className="branch">
          <GitBranch size={14} />
          {repo.branch}
        </span>
        <button
          className="search"
          aria-label="Search repository"
          onClick={() => show("search")}
        >
          <Search size={16} />
          <span>Search repository…</span>
          <kbd>⌘ K</kbd>
        </button>
        <button
          className="import"
          aria-label="Import"
          onClick={() => show("import")}
        >
          <Plus size={17} />
          <span>Import</span>
        </button>
        <button
          className="avatar"
          onClick={() => show("settings")}
          title="Workspace preferences"
        >
          JD
        </button>
      </header>
      <div className="work">
        {side && <div className="shade" onClick={() => toggle(false)} />}
        <aside className="sidebar">
          <div className="nav">
            <div className="secname">
              Workspace
              <button title="Hide sidebar" onClick={() => toggle(false)}>
                <PanelLeftClose size={16} />
              </button>
            </div>
            {views.map((v, i) => (
              <button
                key={v}
                className={view === i ? "on" : ""}
                onClick={() => {
                  navigate(i);
                  mark("");
                }}
              >
                {React.createElement(icons[i], { size: 17 })}
                {v}
              </button>
            ))}
          </div>
          <Tree graph={graph} code={code} current={file} key={version} />
          <div className="aside-bottom">
            <button onClick={() => show("settings")}>
              <Settings size={17} />
              Settings
            </button>
            <button onClick={() => show("help")}>
              <CircleHelp size={17} />
              Help & shortcuts
            </button>
          </div>
        </aside>
        <div className="stage">
          <div className="topline">
            {!side && (
              <button title="Show sidebar" onClick={() => toggle(true)}>
                <PanelLeftOpen size={18} />
              </button>
            )}
            <h1>{views[view]}</h1>
            <button className="analyzed" onClick={() => show("details")}>
              <i />
              Analyzed {minutes ? minutes + "m ago" : "just now"}
            </button>
            <button
              title="Reanalyze repository"
              className="reanalyze"
              onClick={() => run(repo, true)}
            >
              <RefreshCw size={16} />
            </button>
            <button
              className="primary ask"
              onClick={() => inspect(panel === "ai" ? "" : "ai")}
            >
              <MessageSquareCode size={17} />
              Ask AI
            </button>
          </div>
          <div className="content">
            {view === 0 ? (
              <Diagram
                key={version}
                graph={graph}
                select={select}
                selected={panel === "inspect" ? file : ""}
                full={full}
                setFull={maximize}
                focus={focus}
                setFocus={mark}
              />
            ) : view === 1 ? (
              <Code {...common} jump={jump} />
            ) : (
              <Explore
                key={view}
                {...common}
                view={view}
                choose={(f) => {
                  choose(f.path);
                  jump(1);
                  inspect("");
                }}
              />
            )}
            {panel === "inspect" && <Inspector {...common} key={file + line} />}
            {panel === "ai" && (
              <Assistant
                {...common}
                key={version}
                hasFile={!!file || view !== 0}
              />
            )}
          </div>
        </div>
      </div>
      {modal === "search" && <SearchBox {...{ graph, locate, close }} />}
      {modal === "import" && (
        <ImportDialog {...{ close, run, token, storage, remember }} />
      )}
      {modal === "repos" && (
        <Dialog title="Repositories" close={close}>
          <div className="repo-list">
            <button onClick={() => run(sample)}>
              <GH />
              acme/storefront <small>Sample</small>
            </button>
            {history.map((n) => (
              <div key={n} className="row">
                <button
                  onClick={async () => {
                    const r = await get("map:" + n);
                    if (r) run(r);
                  }}
                >
                  <Folder size={17} />
                  {n}
                </button>
                <button
                  title="Remove saved copy"
                  onClick={async () => {
                    await del("map:" + n);
                    refreshHistory();
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <button className="primary block" onClick={() => show("import")}>
            <Plus size={16} />
            Import repository
          </button>
          <button className="outline block" onClick={() => show("details")}>
            Current repository details
          </button>
        </Dialog>
      )}
      {modal === "details" && (
        <Dialog title="Repository details" close={close}>
          <h3>{repo.name}</h3>
          <p>
            {repo.sample
              ? "Bundled sample repository"
              : repo.github
                ? repo.private
                  ? "Private GitHub repository"
                  : "Public GitHub repository"
                : "Uploaded ZIP"}{" "}
            · {repo.branch} {repo.sha?.slice(0, 7)}
          </p>
          <p>
            {graph.list.length} files · {graph.edges.length} relationships ·{" "}
            {graph.packages.size} packages
          </p>
          {[...new Set(graph.list.map((f) => lang(f.path)))].map((l) => (
            <div className="metric" key={l}>
              {l}
              <strong>
                {graph.list.filter((f) => lang(f.path) === l).length} files
              </strong>
            </div>
          ))}
          <p>
            Detected layers include{" "}
            {[...new Set(graph.list.map((f) => f.layer))].join(", ")}. Layer and
            entry point labels are inferred from paths and naming conventions.
          </p>
          {graph.list
            .filter((f) => f.entry || f.warning)
            .map((f) => (
              <button className="textlink" onClick={() => code(f)} key={f.path}>
                {f.warning ? "Partial parse" : "Possible entry"} · {f.path}
              </button>
            ))}
        </Dialog>
      )}
      {modal === "settings" && (
        <Dialog title="Workspace settings" close={close}>
          <label className="row">
            <input
              type="checkbox"
              checked={storage}
              onChange={(e) => remember(e.target.checked)}
            />
            Save imported projects in this browser
          </label>
          <p>
            Saved copies include source files. Remove individual copies from the
            repository switcher. GitHub tokens are never saved.
          </p>
          <button className="outline" onClick={() => show("repos")}>
            Manage repositories
          </button>
          {token.current && (
            <button
              className="outline"
              onClick={() => {
                token.current = "";
                close();
              }}
            >
              Disconnect GitHub
            </button>
          )}
          <h3>Code explanations</h3>
          <p>
            Codemap uses the browser’s on-device language model when available.
            Otherwise, it shows local static analysis with source references.
          </p>
        </Dialog>
      )}
      {modal === "help" && (
        <Dialog title="Help & shortcuts" close={close}>
          <div className="metric">
            Search repository<kbd>Ctrl / ⌘ K</kbd>
          </div>
          <div className="metric">
            Close panel or full screen<kbd>Esc</kbd>
          </div>
          <div className="metric">
            Zoom the map<kbd>Scroll</kbd>
          </div>
          <div className="metric">
            Pan the map<kbd>Drag background</kbd>
          </div>
          <p>
            Select a card to inspect its symbols, imports and references. Solid
            lines indicate source-level relationships. Dashed lines indicate
            possible connections such as matching HTTP paths.
          </p>
          <p>
            Code analysis covers JavaScript, TypeScript and Python, with basic
            SQL and Prisma table detection. Other text files are available from
            Files. For large projects the map shows 30 files per page.
          </p>
        </Dialog>
      )}
      {busy && (
        <Dialog title={busy} close={cancel}>
          <div className="loading">
            <LoaderCircle className="spin" />
            Inspecting source files
          </div>
        </Dialog>
      )}
      {error && (
        <Dialog title="Repository notice" close={() => fail("")}>
          <p className="error">{error}</p>
          <button
            className="outline"
            onClick={() => {
              fail("");
              show("import");
            }}
          >
            Import repository
          </button>
        </Dialog>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
