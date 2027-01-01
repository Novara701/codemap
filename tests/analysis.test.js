import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { analyze, paths } from "../src/analysis.js";
import { unpack, parseRepo } from "../src/imports.js";
import { sample } from "../src/sample.js";
const graph = analyze(sample.files);
test("source-derived imports and HTTP matches have distinct confidence", () => {
  assert.equal(graph.edges.filter((e) => !e.inferred).length, 11);
  const req = graph.edges.find((e) => e.inferred);
  assert.equal(req.to, "src/services/PaymentService.ts");
  assert.equal(req.type, "HTTP");
  assert.equal(graph.by.get(req.to).routes[0].name, "POST /api/payments");
});
test("transitive impact and source references", () => {
  const affected = paths(graph, "src/models/User.ts", true);
  assert.equal(affected.get("src/components/LoginPage.tsx").length, 2);
  const fn = graph.by.get("src/services/AuthService.ts");
  assert.equal(fn.calls[0].name, "findUser");
  assert.equal(fn.calls[0].targetLine, 9);
  assert.deepEqual(fn.symbols[0].params, ["email: string", "password: string"]);
});
test("Python import aliases, methods, return types and calls", () => {
  const g = analyze({
    "main.py":
      "from data import save as write\nclass Client:\n    def run(self, n: int) -> bool:\n        return write(n)\n",
    "data.py": "def save(n):\n    return True",
  });
  const f = g.by.get("main.py");
  assert.equal(f.calls[0].name, "save");
  assert.equal(f.calls[0].owner, "run");
  assert.equal(f.symbols[1].kind, "Method");
  assert.equal(f.symbols[1].returns, "bool");
});
test("module cycles terminate in both directions", () => {
  const g = analyze({
    "a.ts": "import {b} from './b'; export function a(){b()}",
    "b.ts": "import {a} from './a'; export function b(){a()}",
  });
  assert.equal(paths(g, "a.ts").size, 2);
  assert.equal(paths(g, "a.ts", true).size, 2);
});
test("local ZIP preserves relative paths and excludes vendor and environment files", () => {
  const files = unpack(
    zipSync({
      "repo/src/app.py": strToU8("print(4)"),
      "repo/.env.local": strToU8("x"),
      "repo/node_modules/z.js": strToU8("x"),
    }),
  );
  assert.deepEqual(Object.keys(files), ["src/app.py"]);
});
test("reject traversal, overlarge sources and malformed archives", () => {
  assert.throws(
    () => unpack(zipSync({ "../test.js": strToU8("x") })),
    /Unsafe/,
  );
  assert.throws(
    () => unpack(zipSync({ "a.js": new Uint8Array(1048577) })),
    /exceeds/,
  );
  assert.throws(() => unpack(strToU8("hello")));
});
test("only GitHub project URLs and repository names accepted", () => {
  assert.equal(parseRepo("https://github.com/acme/app.git"), "acme/app");
  assert.throws(() => parseRepo("https://example.com/acme/app"));
  assert.throws(() => parseRepo("org/.."));
});
test("database operations link to declared schema models as possible relations", () => {
  const g = analyze({
    "api.ts": "export const read = () => prisma.user.findMany()",
    "schema.prisma":
      "model User {\n id Int @id\n}\nmodel Invoice {\n user User @relation(fields: [userId], references: [id])\n}",
  });
  assert.equal(g.edges[0].inferred, true);
  assert.equal(g.by.get("schema.prisma").operations[0].table, "User");
});
test("CommonJS aliases and TypeScript generics", () => {
  const g = analyze({
    "a.js": "const {save:persist}=require('./b'); persist(1)",
    "b.ts": "export const save = <T>(v:T) => v",
  });
  assert.equal(g.by.get("a.js").calls[0].name, "save");
});
