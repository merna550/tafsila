/** Prints licence field, licence file headline, GPL mentions, unpacked size and direct dependencies of each candidate. */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const skip = /tafsila|esbuild|fast-check|tsx/;
for (const name of Object.keys(pkg.devDependencies).filter((n) => !skip.test(n))) {
  const dir = `node_modules/${name}`;
  if (!existsSync(dir)) {
    console.log(`${name}: MISSING`);
    continue;
  }
  const real = realpathSync(dir);
  const p = JSON.parse(readFileSync(`${real}/package.json`, "utf8"));
  const files = readdirSync(real).filter((f) => /licen[cs]e|copying|notice/i.test(f));
  const text = files.map((f) => readFileSync(`${real}/${f}`, "utf8")).join("\n");
  const size = execFileSync("du", ["-sk", real]).toString().split("\t")[0];
  console.log(
    `${name}@${p.version} | field: ${p.license} | files: ${files.join(",") || "NONE"} | GPL in file: ${/\bA?L?GPL|General Public License/i.test(text)} | ${size}kB | deps: ${Object.keys(p.dependencies ?? {}).join(",") || "-"} | optional: ${Object.keys(p.optionalDependencies ?? {}).join(",") || "-"}`,
  );
  console.log(
    "    " +
      text
        .split("\n")
        .filter((l) => /licen|copyright/i.test(l))
        .slice(0, 3)
        .join(" // ")
        .slice(0, 220),
  );
}
