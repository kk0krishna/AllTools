# Token usage

Spend tokens on the answer, not on reading noise.

## Reading
- Codebase question: `graphify query "<question>"` first (see CLAUDE.md).
  If it misses, grep or glob. After code edits: `graphify update .`.
- Grep or Glob first, then Read only the line range you need (`offset`/`limit`).
- Never re-read a file already in context or one you just edited.
- Never read or search `node_modules/`, `.next/`, `out/`, `coverage/`,
  `.claude/worktrees/`, lockfiles, or build output. Exception: the one
  relevant guide under `node_modules/next/dist/docs/` (see AGENTS.md),
  found by grep, not by listing the folder.
- Wide multi-folder search where only the conclusion matters: one Explore
  subagent, not dozens of reads in this context.

## Commands
- Cap noisy output: `| tail -40`, `--silent`, `--reporter=dot`, `-q`.
- `npm run build` / `tsc`: show errors only, e.g. `2>&1 | grep -E "error|Error" | head -30`.
- Long jobs: run in background, wait for the notification. No polling loops.

## Agents
- Spawn a subagent only when the user asks or the search is too wide for
  this context. Each spawn re-reads context from scratch.
- Brief agents tightly and ask for a short report.

## Replies and code
- Caveman voice in chat (`.claude/rules/caveman.md`).
- Ponytail code (`.claude/rules/ponytail.md`): smallest complete diff.
- Show changed lines plus 1-2 lines of context, never whole files.

## Context
- Suggest `/compact` at phase boundaries (research done, feature landed),
  never mid-change.
- Unrelated new task: suggest a fresh session instead of growing this one.
