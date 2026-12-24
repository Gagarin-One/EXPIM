import { readFileSync, readdirSync, existsSync } from "node:fs";
import { posix as path } from "node:path";
import ts from "typescript";

// Check resolved paths, including type imports and re-exports.
const levels = ["api", "shared", "entities", "features", "core", "app"];
const graph = new Map();
function check(file, target) {
  const [layer, feature] = file.split("/");
  const [dependency, other] = target.split("/");
  if (levels.indexOf(dependency) > levels.indexOf(layer))
    throw Error(file + " cannot import " + target);
  if (
    dependency === "features" &&
    (layer !== "features" || feature !== other) &&
    target !== "features/" + other + "/index"
  )
    throw Error(file + " must use the public exports of " + other);
  if (
    target === "api/client" &&
    !file.includes("/api/") &&
    !file.endsWith("/api") &&
    file !== "core/auth/useSession"
  )
    throw Error(file + " must call an API adapter");
}
for (const name of readdirSync("src", { recursive: true })) {
  if (!/\.tsx?$/.test(name)) continue;
  const file = name.replaceAll("\\", "/").replace(/\.tsx?$/, "");
  const edges = [];
  for (const { fileName: spec } of ts.preProcessFile(
    readFileSync("src/" + name, "utf8"),
  ).importedFiles) {
    if (!spec.startsWith("@/") && !spec.startsWith(".")) continue;
    const target = spec.startsWith("@/")
      ? spec.slice(2)
      : path.join(path.dirname(file), spec);
    const mod = existsSync("src/" + target + "/index.ts")
      ? target + "/index"
      : target;
    check(file, mod);
    edges.push(mod);
  }
  graph.set(file, edges);
}
const done = new Set();
function visit(file, stack = []) {
  if (done.has(file)) return;
  if (stack.includes(file)) throw Error([...stack, file].join(" -> "));
  for (const dep of graph.get(file) ?? []) visit(dep, [...stack, file]);
  done.add(file);
}
for (const file of graph.keys()) visit(file);
console.log("Checked module boundaries and cycles in", graph.size, "files");
