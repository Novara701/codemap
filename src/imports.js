import { unzipSync, strFromU8 } from "fflate";
import { supported } from "./analysis.js";
const MB = 1024 * 1024;
const allowed = (path) =>
  supported.test(path) &&
  !/(^|\/)(node_modules|dist|build|coverage|venv|\.venv|vendor|__pycache__|\.git|__MACOSX|\.next|\.env[^/]*|\.aws|\.ssh)(\/|$)|(?:package-lock\.json|\.min\.js|credentials\.json|secrets?\.json)$/i.test(
    path,
  );
function check(path) {
  if (
    !path ||
    path.length > 600 ||
    /^(?:\/|[A-Za-z]:)|\\|[\x00-\x1f]|(?:^|\/)\.\.(?:\/|$)/.test(path) ||
    path.split("/").length > 50
  )
    throw Error("Unsafe file path in project.");
}
function limit(n, bytes) {
  if (n > 800 || bytes > 15 * MB)
    throw Error(
      "Project exceeds 800 supported files or 15 MB of source. Import a smaller project.",
    );
}
function finish(files) {
  if (!Object.keys(files).length)
    throw Error("No supported text files found in this project.");
  return files;
}
export function unpack(bytes) {
  if (bytes.length > 40 * MB || bytes[0] !== 80 || bytes[1] !== 75)
    throw Error("Choose a valid ZIP file up to 40 MB.");
  let total = 0,
    seen = new Set(),
    count = 0;
  const data = unzipSync(bytes, {
    filter: (entry) => {
      if (++count > 10000) throw Error("ZIP contains too many entries.");
      check(entry.name);
      if (!allowed(entry.name)) return false;
      if (seen.has(entry.name)) throw Error("Duplicate file in ZIP.");
      if (entry.originalSize > MB) throw Error("A source file exceeds 1 MB.");
      seen.add(entry.name);
      limit(seen.size, (total += entry.originalSize));
      return true;
    },
  });
  const names = Object.keys(data),
    prefix = names[0]?.split("/")[0] + "/";
  const root =
    names.every((n) => n.startsWith(prefix)) &&
    !/^(src|app|lib)\/$/.test(prefix)
      ? prefix
      : "";
  const files = Object.create(null);
  for (const name of names) {
    if (!data[name].includes(0))
      files[name.slice(root.length)] = strFromU8(data[name]);
  }
  return finish(files);
}
export function parseRepo(input) {
  const m = input
    .trim()
    .match(/^(?:https:\/\/github\.com\/)?([\w-]+)\/([\w.-]+?)\/?$/i);
  if (!m || /^\.+$/.test(m[2]))
    throw Error("Use a GitHub repository URL or owner/repository.");
  return m[1] + "/" + m[2].replace(/\.git$/, "");
}
export async function github(path, token, raw = false, signal) {
  const response = await fetch("https://api.github.com/" + path, {
    signal,
    redirect: "error",
    headers: {
      Accept: raw
        ? "application/vnd.github.raw+json"
        : "application/vnd.github+json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
  });
  if (!response.ok)
    throw Error(
      response.status === 404
        ? "Repository unavailable. Check its name and your read permissions."
        : response.status === 401
          ? "GitHub rejected this token."
          : response.status === 403
            ? "GitHub request limit or permission restriction. Check your token."
            : "GitHub request failed (" + response.status + ").",
    );
  return raw ? response.text() : response.json();
}
export async function download(input, token, progress, signal) {
  const name = parseRepo(input),
    base = "repos/" + name;
  const api = (path, raw) => github(path, token, raw, signal);
  const repo = await api(base),
    branch = repo.default_branch;
  const tree = await api(
    base + "/git/trees/" + encodeURIComponent(branch) + "?recursive=1",
  );
  if (tree.truncated)
    throw Error(
      "GitHub returned a partial tree. Upload a smaller ZIP instead.",
    );
  const queue = tree.tree.filter(
    (f) => f.type === "blob" && f.mode !== "120000" && allowed(f.path),
  );
  limit(
    queue.length,
    queue.reduce((n, f) => n + f.size, 0),
  );
  for (const f of queue) {
    check(f.path);
    if (f.size > MB) throw Error("A source file exceeds 1 MB.");
  }
  let i = 0,
    done = 0;
  const files = Object.create(null);
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (i < queue.length) {
        const f = queue[i++];
        const text = await api(base + "/git/blobs/" + f.sha, true);
        if (!text.includes("\0")) files[f.path] = text;
        progress("Reading files · " + ++done + " / " + queue.length);
      }
    }),
  );
  return {
    name,
    branch,
    private: repo.private,
    sha: tree.sha,
    github: true,
    files: finish(files),
  };
}
