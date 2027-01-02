# AGENTS.md

Instructions for coding agents (Antigravity, Claude Code, Codex, and anything else) working in this repository. Humans are welcome to read it too; the rules are the same for everyone.

[`CONTRIBUTING.md`](CONTRIBUTING.md) is the source of truth for the development workflow, Hozo conventions, commands, translations, and releases, and [`DESIGN.md`](DESIGN.md) covers architecture and the security model. Read both before your first change. This file does not repeat them; it adds what agents most often get wrong and the ownership conventions every agent must share.

## Toolchain

Local tool versions are declared in [`.mise.toml`](.mise.toml) (`node = "22"`, `rust = "stable"`), matching CI. If `node`, `npm`, or `cargo` are missing from `PATH` in a subshell, prefix commands with `mise exec -- <command>`.

## Before you open a pull request

Run the checks relevant to what you changed, from the repository root:

```sh
npm run lint                         # Biome (`npm run lint:fix` / `npm run format`)
npx vitest run --project=unit        # JS unit tests (a bare `npx vitest run` also runs every story in a browser)
npm run test:storybook -- --run      # Storybook interaction + a11y tests
cd src-tauri && cargo fmt --all -- --check && cargo test   # if Rust changed
```

When changing `lp/`:

```sh
npm run check:lp
cd lp && npm run build
npm run test:lp
```

When touching version files (`package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `lp/src/lib/lpContent.ts`):

```sh
npm run check-version
```

### One worker on a shared machine

When other agents may be running on the same machine, run every build and test with one worker, so that parallel sessions do not saturate the CPU between them. Assume this for local sessions unless you are told otherwise.

| Tool | How |
|---|---|
| Cargo (`build`, `test`, `clippy`) | `CARGO_BUILD_JOBS=1`, or `-j1` |
| Vite / Rolldown / Storybook builds | `RAYON_NUM_THREADS=1` and `UV_THREADPOOL_SIZE=1` |
| tsc 7 / esbuild | `GOMAXPROCS=1` |
| Vitest | `--maxWorkers=1` |

For example:

```sh
UV_THREADPOOL_SIZE=1 npx vitest run --project=unit --maxWorkers=1
cd src-tauri && CARGO_BUILD_JOBS=1 cargo test -j1
```

- **Set these on the command only.** Never put them in repository config: CI keeps full parallelism.
- **Avoid runs you do not need.** While iterating, run only the tests the change touches, and the full suite once before the PR. For Storybook, test only the stories you changed: `npx vitest run --project=storybook <path>`. Build Storybook at most once per change set.
- **Do not rerun a failure blindly.** Read the log before running the command again.

### Guardrails

- **Single IPC boundary**: All frontend `invoke()` calls live in `src/api.ts` (and mock counterparts in `src/demo/createDemoApi.ts`). Do not call `invoke()` from components or hooks.
- **No unconfirmed GUI registry writes**: GUI mutations must go through staging (`useStaged`) and only write via `commands/env.rs` (`apply_env_changes`) after explicit confirmation. CLI write commands (`import`, `set`, `delete`, etc.) must stay dry-run by default and write only with `--apply`.
- **Keep Rust tests platform-independent**: New registry/OS logic belongs behind `EnvBackend` (or a similar trait) with in-memory test coverage so `cargo test` passes on Linux CI without touching a real registry.
- **Keep all locales in sync**: `src/locales/en.json` is the reference; add any new keys to every other file in `src/locales/`. `src/lib/languages.test.ts` fails on missing or extra keys and on placeholder mismatches.
- **Upstream Hozo bugs**: When a change hits a Hozo defect, missing prop, or CSS/behavior quirk, file an issue on `iray-tno/hozo` with a minimal repro and expected behavior. If you add a temporary workaround in Envarly, cite `iray-tno/hozo#<n>` in a comment so it can be removed on the next Hozo upgrade.

## Agent ownership

Several agents work in this repository at once, all through one GitHub account, so an assignee cannot say which of them owns the work. A `taken` label does, on both issues and PRs.

- **Your name** is `<agent>-<n>` — for example `agy-1`, `claude-1`, `claude-2`, `codex-1`, or `codex-2` — and it is given by whoever started you. Do not pick a number yourself: two agents choosing at the same moment would pick the same one. If you were given no name, ask before claiming work.
- **Label names contain no spaces**: `taken:agy-1`, `taken:claude-1`, `taken:codex-1`. Reuse `taken:<your name>` if it exists; do not create a spaced alternative. Otherwise create `taken:<your name>` with colour `#5319e7` and description `Being worked on by <your name>` — the one exception to the label-creation rule below.

### Taking an issue

- **Before starting**, look for any `taken:<agent>-<n>` label on the issue. If another agent has it, leave it, or ask the person who started you.
- **When starting**, add your own label and post a one-line comment: who took it, the branch, and the session link if you have one.
- **When stopping without a fix**, remove the label and say why in a comment so the issue is free again. A PR that says `Fixes #<n>` closes the issue and ends the claim with it; nothing else to undo.

### Owning a pull request

- Put your own `taken` label on **every PR you create**, including standalone fixes/docs with no issue. An issue's label is not automatically inherited by its PRs. Use `gh pr edit <number> --add-label "<your exact label>"` and verify the resulting labels after creation.
- Keep the PR's label as ownership history after merge or closure. An issue's label is an active work claim; a closed PR's label is not one. Change another agent's ownership only after an explicit handoff, not merely because you reviewed or rebased their work.
- **Do not merge** PRs or enable auto-merge without the user's explicit approval.

## Pull requests and commits

- **Branch**: `type/short-kebab-slug` (`feat/`, `fix/`, `chore/`, `docs/`, `test/`). Never commit directly to `main`.
- **Title & commits**: Conventional Commits (`type(scope): summary`, no trailing period). Keep unrelated changes in separate PRs/commits.
- **PR body**: Write in English with a concise **Summary** and **Verification** section listing the exact commands you ran and what they reported.
- **Stacked PRs**: Use `gh stack` (see [`.agents/skills/gh-stack/SKILL.md`](.agents/skills/gh-stack/SKILL.md)) when splitting a change into dependent PRs. After `gh stack submit --auto`, update the auto-generated PR titles/bodies and attach your `taken:<agent>-<n>` label with `gh pr edit`.

## Labels

Apply the appropriate existing label(s) (`bug`, `enhancement`, `documentation`, `needs manual test`) alongside your `taken:<agent>-<n>` label. Do not create new labels other than your own `taken` label; ask in the issue or PR if one seems missing.
