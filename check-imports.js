// Part of `npm run check:types`: a relative import names its file with the `.ts` extension, in
// src/ and tests/ alike. The two tsconfig files accept it, but neither requires it: the one of
// the page takes an import without extension, the other one takes `.js`. Node runs the .ts
// files of the server as they are, so it needs the file's own name.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src", "tests"];
const SOURCE = /\.(ts|mts|cts|tsx)$/;
const COMMENT = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
const SPECIFIER =
  /\b(?:import|export)\b[^;"'`]*?\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\bimport\s+["']([^"']+)["']/g;
// The extensions of a file of code: a relative import of one must be `.ts`.
const CODE = /\.(js|mjs|cjs|jsx|tsx|mts|cts)$/;

function files(directory) {
  let found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules") found = found.concat(files(path));
    } else if (SOURCE.test(entry.name)) {
      found.push(path);
    }
  }
  return found;
}

const problems = [];
for (const root of ROOTS) {
  for (const path of files(root)) {
    const text = readFileSync(path, "utf8").replace(COMMENT, (c) => c.replace(/[^\n]/g, " "));
    for (const match of text.matchAll(SPECIFIER)) {
      const specifier = match[1] ?? match[2] ?? match[3];
      if (!specifier.startsWith("./") && !specifier.startsWith("../")) continue;
      const name = specifier.split("/").pop();
      if (name.endsWith(".ts")) continue;
      if (name.includes(".") && !CODE.test(name)) continue;
      const line = text.slice(0, match.index).split("\n").length;
      const wanted = CODE.test(name) ? specifier.replace(CODE, ".ts") : `${specifier}.ts`;
      problems.push(`${path}:${line}: import "${specifier}": write "${wanted}"`);
    }
  }
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(
    `${problems.length} relative import(s) without the .ts extension of their file.`,
  );
  process.exit(1);
}
