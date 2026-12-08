// Extract static data constants from the original single-file HTML app.
// usage: node extract.mjs <html> <outDir>
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const [, , htmlPath, outDir] = process.argv;
const lines = fs.readFileSync(htmlPath, "utf8").split(/\r?\n/);
const start = lines.findIndex((l) => l.trim() === "<script>");
const decl = /^(const|let|function|document\.|Object\.assign|if\(|fmInit)/;

function grab(name) {
  const i = lines.findIndex((l, k) => k > start && l.startsWith(`const ${name}=`));
  if (i < 0) throw new Error("not found " + name);
  let j = i + 1;
  while (j < lines.length && !decl.test(lines[j])) j++;
  return lines.slice(i, j).join("\n");
}

const ctx = {};
vm.createContext(ctx);
const names = ["NCH", "CFG", "CHT", "MAN", "LEARN", "SUBN", "ORG0", "FMAP", "TOOLN", "MOD", "SIDO", "LV", "LVROLE", "FN", "COM", "POLDEV", "RP0"];
// CFG and NCH share line 313
vm.runInContext(grab("NCH").replace(/const /g, "var "), ctx);
for (const n of names.slice(2)) {
  let src = grab(n);
  // a line may hold several const decls: turn into var
  src = src.replace(/(^|;)const /g, "$1var ");
  try {
    vm.runInContext(src, ctx);
  } catch (e) {
    console.error("fail", n, e.message);
  }
}
fs.mkdirSync(outDir, { recursive: true });
for (const n of names) {
  if (ctx[n] === undefined) { console.error("missing", n); continue; }
  fs.writeFileSync(path.join(outDir, n + ".json"), JSON.stringify(ctx[n], null, 1));
  console.log(n, JSON.stringify(ctx[n]).length);
}
