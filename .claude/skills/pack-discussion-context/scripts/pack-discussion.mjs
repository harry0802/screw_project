#!/usr/bin/env node
// 從討論文字抽出檔案路徑，依 context（laravel/mes/work）分組打包成程式碼上下文，
// 與討論原文合併輸出成單一檔案，方便貼給其他 AI 做二次驗證。
import { execSync } from "child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const CONTEXTS = ["laravel", "mes", "work"];

const args = process.argv.slice(2);
if (args.length === 0 || args[0] === "-h" || args[0] === "--help") {
  console.log(`
用法：node pack-discussion.mjs <討論文字檔案路徑> [--out 輸出檔案路徑]

會抓討論文字裡含 laravel/ mes/ work/ 開頭的檔案或目錄路徑，
依 context 分組打包程式碼，與討論原文合併輸出成一個 Markdown 檔。
`);
  process.exit(0);
}

const inputPath = args[0];
const outIdx = args.indexOf("--out");
const outPath = outIdx !== -1 ? args[outIdx + 1] : null;

const discussionText = readFileSync(inputPath, "utf8");

// 抓「context/.../檔名.副檔名」或「context/.../目錄/」形式的字串
const PATH_PATTERN = /\b(laravel|mes|work)\/[\w.\-\/]+(?:\.\w+|\/)/g;
const rawMatches = [...new Set(discussionText.match(PATH_PATTERN) ?? [])];

const groups = {}; // context -> Set(relative path，已去掉 context 前綴)

rawMatches.forEach((raw) => {
  const clean = raw.replace(/[),.;:]+$/, ""); // 去掉句尾標點誤抓
  const [context, ...rest] = clean.split("/");
  const relative = rest.join("/").replace(/\/+$/, "");
  const absolute = join(REPO_ROOT, context, relative);

  if (!existsSync(absolute)) return; // 過濾掉抓錯、實際不存在的路徑

  groups[context] ??= new Set();
  groups[context].add(relative.includes(".") ? relative : `${relative}/**`);
});

const foundContexts = Object.keys(groups);

if (foundContexts.length === 0) {
  const fallback = outPath ?? join(REPO_ROOT, ".ai-context", `discussion-bundle-${Date.now()}.md`);
  mkdirSync(dirname(fallback), { recursive: true });
  writeFileSync(fallback, `# 討論內容\n\n${discussionText}\n\n> 找不到任何 laravel/ mes/ work/ 開頭且實際存在的檔案路徑，僅輸出討論原文。\n`);
  console.log(`⚠️ 沒抓到任何有效檔案路徑，已輸出純討論內容：${fallback}`);
  process.exit(0);
}

const sections = [`# 討論內容\n\n${discussionText}\n`];

foundContexts.forEach((context) => {
  const includes = [...groups[context]];
  const contextDir = join(REPO_ROOT, context);
  const tmpOut = join(contextDir, `.ai-context-tmp-${Date.now()}.md`);

  const hasWrapper = context === "work" && existsSync(join(contextDir, "scripts/repomix.mjs"));

  if (hasWrapper) {
    execSync(`node scripts/repomix.mjs md ${includes.join(" ")}`, { cwd: contextDir, stdio: "inherit" });
    const produced = join(contextDir, ".ai-context/context.md");
    sections.push(`# 程式碼上下文：${context}\n\n${readFileSync(produced, "utf8")}\n`);
    return;
  }

  execSync(`npx repomix --include "${includes.join(",")}" --style markdown -o "${tmpOut}"`, {
    cwd: contextDir,
    stdio: "inherit",
  });
  sections.push(`# 程式碼上下文：${context}\n\n${readFileSync(tmpOut, "utf8")}\n`);
  rmSync(tmpOut, { force: true });
});

const finalOut = outPath ?? join(REPO_ROOT, ".ai-context", `discussion-bundle-${Date.now()}.md`);
mkdirSync(dirname(finalOut), { recursive: true });
writeFileSync(finalOut, sections.join("\n---\n\n"));

console.log(`\n✅ 已產生合併檔案：${finalOut}`);
console.log(`   涵蓋 context：${foundContexts.join(", ")}`);
