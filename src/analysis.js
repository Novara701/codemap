import { parse } from "@babel/parser";
import { parser } from "@lezer/python";
export const supported =
  /\.(?:[mc]?[jt]sx?|py|sql|prisma|json|toml|ya?ml|css|html|md|graphql|vue|svelte|ini|txt)$/i;
export const executable = /\.(?:[mc]?[jt]sx?|py|sql|prisma|vue|svelte|html)$/i;
export const lang = (p) =>
  ({
    py: "Python",
    tsx: "TypeScript",
    ts: "TypeScript",
    sql: "SQL",
    json: "JSON",
    md: "Markdown",
    prisma: "Prisma",
    jsx: "JavaScript",
    js: "JavaScript",
    cjs: "JavaScript",
    mjs: "JavaScript",
  })[p.split(".").pop()] || p.split(".").pop().toUpperCase();
const ln = (s, i) => s.slice(0, i).split("\n").length;
const role = (p) =>
  /\b(models?|schemas?|db|prisma|database|repository|repositories|entities)\b|\.(sql|prisma)$|Model\./i.test(
    p,
  )
    ? "Database"
    : /\.(tsx|jsx|html|vue|svelte)$|(?:^|\/)(components?|frontend|client|hooks|pages?|views?|store|ui|web)\//i.test(
          p,
        )
      ? "Frontend"
      : executable.test(p)
        ? "Backend"
        : "Other";
function javascript(f) {
  const src = f.source,
    raw = (n) => (n ? src.slice(n.start, n.end) : "");
  const ast = parse(src, {
    sourceType: "unambiguous",
    plugins: [
      "typescript",
      ...(/\.[cm]?ts$/.test(f.path) ? [] : ["jsx"]),
      "decorators-legacy",
    ],
    errorRecovery: true,
  });
  f.warning = ast.errors.length > 0;
  function visit(n, owner, parent) {
    if (!n?.type) return;
    const t = n.type,
      line = n.loc.start.line;
    const exp = t.startsWith("Export");
    if (t === "ImportDeclaration" || (exp && n.source)) {
      const bindings = (n.specifiers || []).map((s) => [
        s.local.name,
        s.imported?.name ||
          (s.type === "ImportDefaultSpecifier" ? "default" : "*"),
      ]);
      f.imports.push({ spec: n.source.value, line, bindings });
    }
    if (exp)
      for (const s of n.specifiers || []) f.exports.push(s.exported?.name);
    const variable = t === "VariableDeclarator",
      fn = variable ? n.init : n;
    const callable = [
      "FunctionDeclaration",
      "FunctionExpression",
      "ArrowFunctionExpression",
      "ObjectMethod",
      "ClassMethod",
      "ClassPrivateMethod",
    ].includes(fn?.type);
    const kind = callable
      ? fn.type.includes("Method")
        ? "Method"
        : "Function"
      : variable
        ? "Variable"
        : {
            ClassDeclaration: "Class",
            TSInterfaceDeclaration: "Interface",
            TSTypeAliasDeclaration: "Type",
            TSEnumDeclaration: "Enum",
          }[t];
    const name = n.id?.name || n.key?.name;
    if (kind && name) {
      const exported = parent?.type?.startsWith("Export") || parent?.exported;
      if (exported) f.exports.push(name);
      const symbol = {
        name,
        kind:
          callable && /^use[A-Z]/.test(name)
            ? "Hook"
            : callable && /^[A-Z]/.test(name) && f.layer === "Frontend"
              ? "Component"
              : kind,
        line,
        end: n.loc.end.line,
        params: fn?.params?.map(raw),
        returns: raw(fn?.returnType?.typeAnnotation),
        default: parent?.type === "ExportDefaultDeclaration",
      };
      f.symbols.push(symbol);
      if (callable) owner = symbol;
    }
    if (t === "ReturnStatement" && owner && !owner.returns && n.argument)
      owner.returns = raw(n.argument).slice(0, 120);
    if (
      t === "CallExpression" ||
      t === "OptionalCallExpression" ||
      t === "NewExpression"
    ) {
      const callee = raw(n.callee),
        arg = n.arguments[0]?.value;
      if (
        (callee === "require" || n.callee.type === "Import") &&
        typeof arg === "string"
      ) {
        const id = parent?.type === "VariableDeclarator" ? parent.id : null;
        const bindings =
          id?.type === "ObjectPattern"
            ? id.properties
                .filter((p) => p.key?.name && p.value?.name)
                .map((p) => [p.value.name, p.key.name])
            : id?.name
              ? [[id.name, "*"]]
              : [];
        f.imports.push({ spec: arg, line, bindings });
      }
      if (/^exports\./.test(callee)) f.exports.push(callee.slice(8));
      if (/^(?:db|prisma|sequelize|session)\./i.test(callee))
        f.operations.push({ name: callee, line, kind: "Database operation" });

      const route = callee.match(
        /^(?:app|router|server|fastify)\.(get|post|put|delete|patch|use)$/i,
      );
      if (route && typeof arg === "string")
        f.routes.push({
          name: route[1].toUpperCase() + " " + arg,
          path: arg,
          line,
          handler: n.arguments.at(-1)?.name,
        });
      if (/^(fetch|axios(?:\.\w+)?)$/.test(callee) && typeof arg === "string")
        f.requests.push({ path: arg, line, owner: owner?.name });
      f.rawCalls.push({
        name: callee.split(".").pop(),
        callee,
        line,
        owner: owner?.name,
      });
    }
    if (t === "JSXOpeningElement")
      f.rawCalls.push({
        name: raw(n.name),
        callee: raw(n.name),
        line,
        owner: owner?.name,
      });
    if (t === "VariableDeclaration" && parent?.type.startsWith("Export"))
      n.exported = true;
    for (const k in n) {
      if (k === "loc" || k === "extra") continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((c) => visit(c, owner, n));
      else if (v && typeof v.type === "string") visit(v, owner, n);
    }
  }
  visit(ast.program);
}
function python(f) {
  const src = f.source,
    raw = (n) => (n ? src.slice(n.from, n.to) : "");
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === "\n") starts.push(i + 1);
  const lineAt = (i) => {
    let lo = 0,
      hi = starts.length;
    while (lo < hi) {
      let mid = (lo + hi) >> 1;
      if (starts[mid] <= i) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  function walk(n, owner, cls) {
    const line = lineAt(n.from);
    if (n.type.isError) f.warning = true;
    if (n.name === "ImportStatement") {
      const [, base, names] =
        raw(n)
          .replace(/[()\n]/g, " ")
          .match(/^(?:from\s+([.\w]+)\s+)?import\s+(.+)/) || [];
      for (const part of (names || "").split(",")) {
        const [name, alias] = part.trim().split(/\s+as\s+/);
        if (name)
          f.imports.push({
            spec: base || name,
            bindings: [[alias || name, base ? name : "*"]],
            line,
          });
      }
    }
    if (
      ["FunctionDefinition", "ClassDefinition", "AssignStatement"].includes(
        n.name,
      )
    ) {
      const name = raw(n.getChild("VariableName"));
      const kind =
        n.name === "ClassDefinition"
          ? "Class"
          : n.name === "AssignStatement"
            ? "Variable"
            : cls
              ? "Method"
              : "Function";
      if (name) {
        const sym = {
          name,
          line,
          end: lineAt(n.to - 1),
          kind,
          params: n.getChild("ParamList")
            ? [raw(n.getChild("ParamList")).slice(1, -1)]
            : undefined,
          returns: raw(n.getChild("TypeDef")).replace(/^->\s*/, ""),
        };
        f.symbols.push(sym);
        if (!owner && !cls && !name.startsWith("_")) f.exports.push(name);
        if (kind === "Class") cls = name;
        if (sym.params) owner = sym;
      }
    }
    if (n.name === "ReturnStatement" && owner && !owner.returns)
      owner.returns = raw(n).slice(6, 126).trim();
    if (n.name === "CallExpression") {
      const callee = raw(n.firstChild);
      if (/^(?:db|session)\.|\.objects\./i.test(callee))
        f.operations.push({ name: callee, line, kind: "Database operation" });
      f.rawCalls.push({
        name: callee.split(".").pop(),
        callee,
        line,
        owner: owner?.name,
      });
    }
    for (let child = n.firstChild; child; child = child.nextSibling)
      walk(child, owner, cls);
  }
  walk(parser.parse(src).topNode);
  for (const m of src.matchAll(
    /^\s*@\w+\.(get|post|put|patch|delete|route)\(['"]([^'"]+)/gm,
  ))
    f.routes.push({
      path: m[2],
      name: m[1].toUpperCase() + " " + m[2],
      line: ln(src, m.index),
    });
}
function resolve(f, s, by) {
  const py = f.path.endsWith(".py");
  const rel = s.startsWith(".");
  const names = py ? s.replace(/^\.+/, "").replaceAll(".", "/") : s;
  const parts = rel ? f.path.split("/").slice(0, -1) : [];
  if (py && rel)
    for (let i = 1; i < s.match(/^\.+/)[0].length; i++) parts.pop();
  for (const bit of names.split("/"))
    if (bit === "..") parts.pop();
    else if (bit && bit !== ".") parts.push(bit);
  const base = parts.join("/");
  const options = [base];
  if (!rel && !py && !s.startsWith("@/") && !s.startsWith("src/"))
    return undefined;
  if (!rel)
    options.push(
      base.replace(/^@\//, "src/"),
      "src/" + base,
      f.path.split("/").slice(0, -1).concat(base).join("/"),
    );
  if (base.endsWith(".js")) options.push(base.slice(0, -3));
  for (const root of options)
    for (const suffix of [
      "",
      ".ts",
      ".tsx",
      ".js",
      ".jsx",
      ".py",
      "/__init__.py",
      ".mjs",
      ".cjs",
      ".json",
      "/index.ts",
      "/index.tsx",
      "/index.js",
      "/index.jsx",
    ])
      if (by.has(root + suffix)) return root + suffix;
}
export function analyze(files) {
  const list = Object.entries(files).map(([path, source]) => {
    const file = path.split("/").pop(),
      name = file.replace(/\.[^.]+$/, "");
    const f = {
      path,
      file,
      name,
      source,
      layer: role(path),
      imports: [],
      symbols: [],
      exports: [],
      routes: [],
      operations: [],
      rawCalls: [],
      calls: [],
      requests: [],
      entry: /^(index|main|app|server|__main__|manage)$/.test(name),
    };
    try {
      if (/\.[cm]?[jt]sx?$/i.test(path)) javascript(f);
      if (path.endsWith(".py")) python(f);
      if (/\.(prisma|sql)$/i.test(path))
        for (const m of source.matchAll(
          /(?:^\s*model|create\s+table(?:\s+if\s+not\s+exists)?)\s+["`]?([\w.]+)/gim,
        ))
          f.symbols.push({
            name: m[1],
            kind: "Table",
            line: ln(source, m.index),
          });
      if (path.endsWith(".prisma"))
        for (const m of source.matchAll(
          /^[ \t]*([a-zA-Z_]\w*)[ \t]+(\w+)(?:\[\]|\?)?[ \t]*.*@relation\b/gm,
        ))
          f.operations.push({
            name: m[1] + " → " + m[2],
            kind: "Model relation",
            line: ln(source, m.index),
            table: m[2],
          });
      if (path.endsWith(".sql"))
        for (const m of source.matchAll(/\bREFERENCES\s+["`]?([\w.]+)/gi))
          f.operations.push({
            name: "REFERENCES " + m[1],
            kind: "Foreign key",
            line: ln(source, m.index),
            table: m[1],
          });
      if (file === "package.json") {
        const j = JSON.parse(source);
        f.dependencies = Object.keys({
          ...j.dependencies,
          ...j.devDependencies,
        });
        f.entryFile = j.main;
      }
    } catch {
      f.warning = true;
    }
    f.exports = [...new Set(f.exports.filter(Boolean))];
    return f;
  });
  const by = new Map(list.map((f) => [f.path, f])),
    edges = [],
    packages = new Map(),
    edgeKeys = new Set();
  function edge(from, to, type, line, inferred = false) {
    const key = JSON.stringify([from, to, type]);
    if (from !== to && !edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push({ from, to, type, line, inferred });
    }
  }
  for (const f of list) {
    for (const dep of f.dependencies || []) packages.set(dep, []);
    if (f.entryFile) {
      const entry = by.get(resolve(f, "./" + f.entryFile, by));
      if (entry) entry.entry = true;
    }
  }
  for (const f of list) {
    for (const i of f.imports) {
      i.path = resolve(f, i.spec, by);
      if (!i.path && f.path.endsWith(".py") && i.bindings.length)
        i.path = resolve(
          f,
          i.spec + (i.spec.endsWith(".") ? "" : ".") + i.bindings[0][1],
          by,
        );
      if (i.path) edge(f.path, i.path, "Import", i.line);
      else if (!i.spec.startsWith(".") && !i.spec.startsWith("@/")) {
        const dep = i.spec.startsWith("@")
          ? i.spec.split("/").slice(0, 2).join("/")
          : i.spec.split("/")[0];
        if (!packages.has(dep)) packages.set(dep, []);
        packages.get(dep).push({ path: f.path, line: i.line });
        i.package = dep;
      }
    }
    for (const c of f.rawCalls) {
      const parts = c.callee.split(".");
      let target = f,
        identifier = c.name,
        uncertain = false;
      const imp = f.imports.find(
        (i) => i.path && i.bindings.some((b) => b[0] === parts[0]),
      );
      if (imp) {
        target = by.get(imp.path);
        const original = imp.bindings.find((b) => b[0] === parts[0])[1];
        if (parts.length === 1)
          identifier =
            original === "default"
              ? target.symbols.find((s) => s.default)?.name || c.name
              : original;
        else uncertain = true;
      } else if (parts.length > 1 && parts[0] !== "this" && parts[0] !== "self")
        continue;
      const symbol = target.symbols.find(
        (s) => s.name === identifier && (s.params || s.kind === "Class"),
      );
      if (symbol)
        f.calls.push({
          ...c,
          name: identifier,
          path: target.path,
          targetLine: symbol.line,
          inferred: uncertain || parts.length > 1,
        });
    }
    for (const req of f.requests)
      for (const t of list)
        for (const route of t.routes)
          if (req.path === route.path) {
            edge(f.path, t.path, "HTTP", req.line, true);
            f.calls.push({
              ...req,
              path: t.path,
              name: route.handler || route.name,
              targetLine:
                t.symbols.find((s) => s.name === route.handler)?.line ||
                route.line,
              inferred: true,
            });
          }
    for (const operation of f.operations) {
      const table = operation.table || operation.name.split(".")[1];
      if (!table) continue;
      for (const t of list)
        if (
          t.symbols.some(
            (s) =>
              s.kind === "Table" &&
              s.name.toLowerCase() === table.toLowerCase(),
          )
        )
          edge(
            f.path,
            t.path,
            operation.kind,
            operation.line,
            !operation.table,
          );
    }
    delete f.rawCalls;
  }
  return { list, by, edges, packages };
}
export function paths(graph, start, reverse = false, edges = graph.edges) {
  const result = new Map([[start, []]]);
  for (const [key, path] of result)
    for (const e of edges) {
      const [from, to] = reverse ? [e.to, e.from] : [e.from, e.to];
      if (key === from && !result.has(to)) result.set(to, [...path, e]);
    }
  return result;
}
