import { run, claudeCode } from "@ai-hero/sandcastle";
import { docker } from "@ai-hero/sandcastle/sandboxes/docker";

// Blank template: customize this to build your own orchestration.
// Run this with: npx tsx .sandcastle/main.mts
// Or add to package.json scripts: "sandcastle": "npx tsx .sandcastle/main.mts"
//
// Pin a single issue instead of letting the agent pick by priority:
//   npx tsx .sandcastle/main.mts 12
//
// Override the iteration cap (default 3):
//   npx tsx .sandcastle/main.mts 12 5

const targetIssue = process.argv[2] ?? "";
const maxIterations = Number(process.argv[3]) || 30;

await run({
  agent: claudeCode("claude-sonnet-5", { effort: "medium" }),
  sandbox: docker({
    // Docker-outside-of-Docker: bind-mount the host's socket so the agent can
    // drive `docker compose` for the `webapp` (Oracle Free) sandbox without
    // needing its own PHP/Composer/Oracle-client toolchain — see
    // docker-compose.yml's `docker-webapp-db`/`laravel-app` services and
    // README.md "DB 連線策略". `docker`/CLI is installed in .sandcastle/Dockerfile.
    mounts: [
      { hostPath: "/var/run/docker.sock", sandboxPath: "/var/run/docker.sock" },
    ],
    groups: ["docker"],
  }),
  promptFile: "./.sandcastle/prompt.md",
  promptArgs: {
    TARGET_ISSUE: targetIssue,
  },
  maxIterations,
});
