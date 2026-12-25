# Envarly — Design Notes

Architecture decisions, security model, and data format specs. Not a tutorial; read this when you need to understand *why* something works the way it does.

---

## Architecture

```
src/                    React frontend (TypeScript)
  api.ts                Tauri command bridge — all invoke() calls live here
  App.tsx               Root: state, layout, dialog orchestration
  hooks/
    useStaged.ts        Staging area: Map<"Scope:name", StagedChange>; effectiveVars merge
    useUndoStack.ts     Generic undo/redo stack (stage-level Ctrl+Z/Y)
    useStagingHandlers.ts  Orchestrates all stage operations and undo pushes
    useEnvVars.ts       Registry polling + refresh
    useTheme.ts         System, light and dark preferences; live OS theme tracking
  lib/
    diff.ts             Pure snapshot diff — no side effects
    listDiff.ts         Ordered (LCS) entry diff for ;-separated values, with context folding
    lint.ts             %VAR% reference lint; Windows built-in allowlist
    secrets.ts          Name-based + value-pattern secret detection (35+ formats)
  components/
    AppHeader/          Top bar: refresh, staged-change count, apply/discard, menu
    Sidebar/            Variable list, search, keyboard nav (ARIA listbox); M/A/D markers
    DetailPanel/        Edit → stage locally; local Ctrl+Z undo before staging
    PathEditor/         Drag-and-drop path list + per-entry validation + %VAR% lint
    ListEditor/         Generic sortable list editor (semicolon or comma separator)
    PathBanner/         Banner shown on launch when Envarly is not yet in User/System PATH
    StagedModal/        Apply confirmation: changes-only / full diff per variable
    NewVarModal/        New variable creation dialog
    DiffPanel/          External-change review: accept or revert per variable
    ValueDiff/          Shared value diff used by StagedModal, DiffPanel, and SnapshotPanel
    SnapshotPanel/      Snapshot list (rendered in right sidebar)
    ImportExportPanel/  Import/Export wizard (rendered in modal)
    LicensesPanel/      Envarly MIT license + third-party OSS listing (rendered in modal)
    ui/                 Atomic components: Button, TextInput, Textarea, Badge, Modal, …

src-tauri/src/          Rust backend
  lib.rs                Entry point: CLI dispatch or Tauri run
  commands/             Tauri command handlers per domain (env, export, launch, path, process, snapshot, update, users)
  env_store.rs          Registry read/write via winreg; EnvBackend trait + MemBackend for tests
  env_backend.rs        Windows registry implementation (WinregBackend)
  model.rs              Shared domain types and serialization
  path_manage.rs        PATH status check (userHasEntry / systemHasEntry) + propose-add
  path_backend.rs       PATH manipulation backend trait
  snapshot.rs           Snapshot save/list/restore + DPAPI encryption
  crypto.rs             DPAPI wrapper (protect/unprotect)
  export/               JSON, .reg, and IaC format (PS1, DSC v2/v3, Ansible) export implementations
  import.rs             Backend-agnostic diff for `envarly import`/`set` (merge/replace, kind inference)
  user_hive.rs          Loading and editing other local accounts' registry hives
  diagnostics.rs        Environment diagnostics shared by the GUI panel and `envarly doctor`
  path_edit.rs          Entry-level PATH add/remove/clean for `envarly path`
  shell_sync.rs         Shell statements for `envarly shell-sync` (PowerShell, POSIX sh, cmd quoting)
  profile.rs            Terminal profiles: TOML files, the plan for `profile use`/`off`, and the record that undoes them
  process_env.rs        Reads a running process's environment block (PEB) and compares it with the registry
  secrets.rs            Secret detection mirrored from src/lib/secrets.ts, to mask CLI output
  en_locale.rs          The GUI's English strings (en.json), so CLI output matches the GUI
  cli.rs                CLI subcommands (clap): get/list/export/doctor/check/path list/snapshot list/diff/shell-sync/process/profile are read-only (profile new writes only a profile file); import/set/delete, path add/remove/dedup/clean and snapshot restore write behind --apply
  error.rs              EnvarlyError (thiserror)
```

### Frontend ↔ Backend boundary

All communication goes through `src/api.ts`. No `invoke()` call appears anywhere else in the frontend. This makes the boundary easy to audit, mock in tests, and replace if the IPC layer changes.

### Staging area

All edits are **staged locally** via `useStaged` before any registry write. The registry is never touched until the user clicks **Apply N staged changes** in the header.

1. User edits a value in DetailPanel → clicks **Stage** → `stageSet()` called, no IPC
2. Import → click "Stage N variables" → `stageImport()`, no IPC
3. Snapshot → click "Stage restore" → `stageSnapshot()`, no IPC
4. Sidebar shows **M** (modified) / **A** (added) / **D** (to-be-deleted) markers on staged items
5. User clicks **Apply N staged changes** (header) → unified diff modal → click **Apply to registry** → batch `api.setEnvVar`/`api.deleteEnvVar` + `WM_SETTINGCHANGE` broadcast → `clearStaged()`

`effectiveVars` (from `useStaged`) merges registry vars with staged changes; Sidebar and DetailPanel always display this merged view. Staged-deleted vars remain visible with a D marker so they can be unstaged.

### Local pre-stage undo

DetailPanel maintains a second, independent undo stack (`localHistory` ref) for edits that have not yet been staged. Ctrl+Z fires `handleDiscard`, which works at two granularities:

- **Text edits** — revert to the last structural checkpoint (drag/add/remove outcome)
- **Structural ops** (drag reorder, add, remove) — undo the operation itself, one step at a time

Pre-op and post-op values are both pushed as checkpoints when a structural change is confirmed (in `handleValueChange`, triggered after `onBeforeReorder`). This gives independent undo for interleaved text-then-drag sequences. The local stack is cleared whenever the selected variable changes or a change is staged.

### External change detection

The baseline is the registry state the user last saw. `computeDiff()` (`src/lib/diff.ts`) compares the registry with it, returning `DiffEntry[]` (added / removed / changed, per scope).

`setBaseline()` (`src/lib/baseline.ts`) also stores the baseline in `last-seen.snap`, so the next run starts from it and shows what changed while Envarly was closed. This includes writes by the Envarly CLI. Changes waiting for review are not part of the baseline: quitting without closing the panel shows them again next time. On the first run, or if the file cannot be read, the baseline is the current registry.

| Check | On differences |
|---|---|
| Startup, refresh, account switch | Opens the external-changes panel |
| Window focus, with no dialog open | Only updates the count in the header. Neither a dialog nor a reload may interrupt typing; the list is reloaded when the panel closes |

Nothing runs in the background, and Envarly cannot tell which program made a change.

### Diff display

All three diff views (apply confirmation, external changes, snapshot preview/compare) render values through `ValueDiff`. A `;`-separated value is split into entries and diffed in order with `diffList()` (`src/lib/listDiff.ts`), so a moved entry shows as removed where it was and added where it is now; order is what PATH resolves by. Unchanged runs are folded to two lines of context in the changes-only view. Other values show old and new text, wrapped. The external-change and snapshot views mask secrets until revealed; the apply confirmation shows your own staged values as typed.

### Changes made by other programs before an apply

A staged edit carries the registry value and type it was based on. `apply_env_changes` compares these with the registry before writing anything (`check_staged_changes`). If a variable has neither that value nor the one about to be written, another program changed it in the meantime, and writing would discard that change: nothing is written, and the conflicting variables are returned with their current values. The review stays open and compares against those values, so applying again is an informed choice. The registry has no compare-and-swap, so a write that lands in the moment between the check and the apply can still be lost; the automatic snapshot does not hold it.

After an apply, the external-change baseline is updated only for the applied variables, so changes other programs made to the rest are still reported.

### Apply progress and rollback

`apply_changes_with` (Rust) takes a per-change progress callback; the `apply_env_changes` command emits an `apply-progress` event per variable. The frontend subscribes via `api.onApplyProgress` before calling `applyEnvChanges`, so a fast apply cannot emit events before the listener attaches.

If a batch fails, only the mutations already completed are restored, in reverse order. Each restoration first checks the current value and registry type, so a change another process made in the meantime is kept and reported as unresolved. This is best-effort rollback, not a registry transaction: process termination can interrupt it, and another writer can race a restoration.

### Test isolation

`env_store.rs` defines the `EnvBackend` trait. The production `WinregBackend` (`env_backend.rs`) is compiled only on Windows. Tests use `MemBackend`, an in-memory map defined alongside the trait, so `cargo test` never touches the registry and runs on Linux in CI.

---

## Security model

### Read-only until confirmed

**GUI writes require explicit confirmation.** Import preview is parsed into a structure staged locally; the user must click "Apply N staged changes" and confirm in the diff modal before any write happens. No GUI mutation escapes the `commands::set_env_var` / `commands::delete_env_var` / `commands::apply_env_changes` handlers — the latter is what "Apply N staged changes" actually calls.

The CLI's `get`/`list`/`export` are read-only. `import`/`set`/`delete` are a separate, intentional write path — see [CLI mode](#cli-mode) — gated by an explicit `--apply` flag instead of a confirmation dialog, since there's no GUI to show one.

### Content Security Policy

`tauri.conf.json` uses a strict CSP. `default-src 'self'` is intentional — Envarly handles environment variables which may contain secrets (API keys, tokens), so no external resource loading is allowed.

### External links

Links to GitHub or other external URLs must use `tauri_plugin_opener::open_url()` (Rust) / `api.openUrl()` (TS), never `<a href>` with a bare URL. This keeps the webview's navigation policy intact.

### Secret detection

Name-based heuristics (`*_KEY`, `*_TOKEN`, `*_SECRET`, `*_PASSWORD`, …) plus value-pattern matching across 35+ token formats detect likely secrets. Detection runs client-side and is advisory only — it never blocks operations.

---

## Snapshot format

### File location

```
%LOCALAPPDATA%\Envarly\snapshots\<id>.snap
```

### Encryption

Each `.snap` file is a DPAPI-encrypted blob (`CryptProtectData`, `CRYPTPROTECT_UI_FORBIDDEN`). The plaintext is UTF-8 JSON. Only the Windows user account that created the snapshot on the same machine can decrypt it.

Non-Windows builds (CI) use a passthrough (no encryption) so tests can run without the DPAPI subsystem.

### Automatic snapshots

`apply_env_changes` (and the CLI's `--apply`) saves a snapshot labelled `auto: before apply` before writing anything, and aborts the apply if that save fails. The label marks the snapshot as automatic; renaming one makes it a manual snapshot.

- If the newest snapshot already holds the same environment, no file is added. An automatic one has its `createdAt` moved to now; a manual one is left untouched.
- Only the newest `AUTO_KEEP` (20) automatic snapshots are kept; older ones are deleted after a new one is saved. Manual snapshots are never deleted automatically. A failed prune does not stop the apply.

### Versioning

The JSON payload contains a `version` field. Current version is **2**.

| Version | Format | Notes |
|---------|--------|-------|
| 0 | Plaintext `.json` | Pre-encryption era; `.snap` filter ignores these files |
| 1 | DPAPI-encrypted `.snap` | Values are plain strings; read through `LegacySnapshotMeta` as kind `String` |
| 2 | DPAPI-encrypted `.snap` | Each value is `{ value, kind }` (`String` / `ExpandString`); current |

**Migration policy:**

- Reading: `read_snap` parses the current shape and falls back to `LegacySnapshotMeta` for version 1 (string values). If `version == 0`, the file has the old extension (`.json`) and will never be listed since `list_snapshots_from` filters for `.snap`. No active migration needed.
- Writing: always write `SNAPSHOT_FORMAT_VERSION` (currently 2).
- On format change: increment `SNAPSHOT_FORMAT_VERSION`, add a migration branch in `read_snap` that converts the old shape to the current struct before returning it. Keep the constant and the version history table above up to date.

### Struct shape (v2)

```json
{
  "version": 2,
  "id": "20240615T120000Z",
  "createdAt": "2024-06-15T12:00:00Z",
  "label": "before npm install",
  "snapshot": {
    "user": {
      "VAR": { "value": "my_value", "kind": "String" }
    },
    "system": {
      "PATH": { "value": "C:\\Tools;...", "kind": "ExpandString" }
    },
    "otherUser": null
  }
}
```

---

## Data directories

| Purpose | Path |
|---------|------|
| Snapshots | `%LOCALAPPDATA%\Envarly\snapshots\` |
| Last seen registry state (same encrypted format, not listed as a snapshot) | `%LOCALAPPDATA%\Envarly\last-seen.snap` |

No other files are written. Settings are kept in Tauri's default store if added later.

---

## CLI mode

When launched with arguments, `try_run_cli()` intercepts before the GUI starts and exits the process after the command completes.

`get`/`list`/`export`/`doctor`/`check`/`path list`/`snapshot list`/`snapshot diff`/`shell-sync`/`process list`/`process diff` read the registry and never write, and neither do `profile list`/`show`/`use`/`off`; `snapshot create` writes only a snapshot file, and `profile new` only a profile file. `import`/`set`/`delete` and `path add`/`remove`/`dedup`/`clean` are dry-run by default and only call `env_store::apply_changes()` when `--apply` is passed. This is the GUI's shared apply path with best-effort rollback of completed mutations. Restoration checks for conflicting external changes and reports unresolved entries; it does not provide crash safety or transactional isolation.

```
envarly get <NAME> [--scope user|system]
envarly list [--scope user|system] [--format text|json] [--show-secrets]
envarly export [--scope user|system] [--format json|reg|ps1|dsc-v2|dsc-v3|ansible] [--output <path>]
envarly import <file> [--format json|reg] [--scope user|system] [--strategy merge|replace] [--apply]
envarly set <NAME> <VALUE> [--scope user|system] [--kind auto|string|expand-string] [--apply]
envarly delete <NAME> [--scope user|system] [--apply]
envarly doctor [--format text|json]
envarly check <COMMAND_OR_PATH> [--format text|json]
envarly path list [--scope effective|user|system] [--format text|json]
envarly path add <DIR> [--scope user|system] [--prepend] [--apply]
envarly path remove <DIR> [--scope user|system] [--apply]
envarly path dedup [--scope user|system] [--apply]
envarly path clean [--scope user|system] [--missing] [--duplicates] [--apply]
envarly snapshot list [--format text|json]
envarly snapshot create [LABEL]
envarly snapshot diff <ID|latest> [OTHER_ID] [--scope all|user|system]
envarly snapshot restore <ID|latest> [--scope all|user|system] [--apply]
envarly snapshot delete <ID|latest> [--apply]
envarly shell-sync --shell pwsh|bash|cmd [--all]
envarly process list [FILTER] [--format text|json]
envarly profile list
envarly profile show <NAME>
envarly profile new <NAME> [--from VAR,VAR] [--force]
envarly profile use <NAME> --shell pwsh|bash|cmd
envarly profile off --shell pwsh|bash|cmd
envarly process diff <PID|NAME> [--format text|json]
```

`shell-sync` prints statements for the calling shell to evaluate, setting each variable whose effective value (`diagnostics::effective_values`: personal over System, PATH joined, `REG_EXPAND_SZ` expanded by Windows' reference rules) differs from the shell's own environment. Values are single-quoted for PowerShell and POSIX shells and escaped character by character for cmd (`%%`, then `^` before `^&|<>"`), so no value can run as code. Names Windows sets at logon (`USERNAME`, `USERPROFILE`, …) are left out, and variables deleted from the registry are not unset: the shell's environment cannot tell them apart from variables it was given some other way.

`process diff` reads another process's environment without changing it: `process_env.rs` opens the process with `PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_VM_READ`, finds the environment block through the PEB (`NtQueryInformationProcess`, then `ReadProcessMemory`), and parses the UTF-16 block. Only 64-bit processes are read; WOW64 processes are refused rather than guessed at. The block is compared with the same `effective_values` as `shell-sync`, and every variable lands in one group: stale (the registry value changed after the process started), missing (added to the registry since), set by the process or whatever launched it, or provided by Windows at logon. Elevated or protected processes need Envarly to run as administrator, and some cannot be read at all; that case is reported as an error, never retried with more rights. The GUI inspector (`commands/process.rs`, Processes in the header menu, the command palette, or the post-apply banner) calls the same functions and refuses while another account is selected, since running processes carry the signed-in user's environment.

`profile use` changes one terminal, never the registry. A profile is a plain TOML file in `%APPDATA%\Envarly\profiles\` (or `%ENVARLY_PROFILES_DIR%`): `[set]` values, an `unset` list, and `[path]` `prepend`/`append`/`remove` entries that compare like `path add`/`remove` and never replace PATH as a whole. Plain text was chosen over DPAPI so profiles can be read, edited and kept in dotfiles. Profiles are for paths and proxy URLs, so `profile new --from` warns when it copies a value that looks like a secret. `profile.rs` plans against the terminal's environment, which Envarly inherits from the shell, and prints statements through `shell_sync::script`. In Git Bash, PATH arrives converted to Windows form, so it is converted back whole with `cygpath -u -p`. Next to the changes, the script records what they replaced in the shell itself: `ENVARLY_PROFILE`, `ENVARLY_PROFILE_VARS`, and `ENVARLY_PROFILE_OLD_<NAME>` for each variable that was set before. `profile off` restores from that record, and `profile use` restores first too, so switching profiles never stacks PATH entries. A variable changed by hand after `use` is still put back by `off`. Nothing outside the shell holds state, so closing the terminal discards the profile.

Text output that shows values for a person to read (`list`, and the change previews of `set`/`import`/`snapshot diff`/`snapshot restore`) prints `********` for secrets, detected by `secrets.rs` with the same rules as the GUI (`src/lib/secrets.ts`). `--show-secrets` turns this off. Output meant for programs (`get`, `export`, `--format json`, `shell-sync`) always carries real values.

The `path` subcommands compare entries with `diagnostics::path_key` (expanded, case-insensitive, trailing slash ignored), the same key as `doctor`'s duplicate check. `path add` never creates an entry `doctor` would then report as a duplicate. `path dedup`/`clean` remove exactly the duplicate and missing entries `doctor` reports, keeping the first of each duplicate.

---

## Component sizing conventions

Spacing follows a 4px/8px grid. Tailwind class mapping:

| Intent | Classes |
|--------|---------|
| Button (sm) | `px-4 py-2.5 text-sm` |
| Button (md) | `px-5 py-3 text-sm font-medium` |
| IconButton | `p-1.5` |
| Input / Textarea | `px-4 py-2.5 text-sm` |
| Sidebar item | `px-4 py-2.5 rounded` |
| Badge | `px-3 py-1 text-xs` |

---

## Storybook

Deployed to GitHub Pages at `/envarly/storybook/` on push to `main` (handled by `pages.yml`). The multi-language landing page (built with Astro in `lp/`) lives at the `/envarly/` root. Theme toggle (dark/light) uses `globalTypes` — the `backgrounds` addon is not used.
