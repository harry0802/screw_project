import { run, claudeCode } from "@ai-hero/sandcastle";
import { docker } from "@ai-hero/sandcastle/sandboxes/docker";

// Blank template: customize this to build your own orchestration.
// Run this with: npx tsx .sandcastle/main.mts
// Or add to package.json scripts: "sandcastle": "npx tsx .sandcastle/main.mts"
//
// Pin a single issue instead of letting the agent pick by priority:
//   npx tsx .sandcastle/main.mts 12
//
// Override the iteration cap (default 30):
//   npx tsx .sandcastle/main.mts 12 5

const targetIssue = process.argv[2] ?? "";
const maxIterations = Number(process.argv[3]) || 30;

await run({
  agent: claudeCode("claude-sonnet-5-5", { effort: "medium" }),
  sandbox: docker(),
  promptFile: "./.sandcastle/prompt.md",
  promptArgs: {
    TARGET_ISSUE: targetIssue,
  },
  maxIterations,
});
