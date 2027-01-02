# Envarly

[![Tests](https://github.com/iray-tno/envarly/actions/workflows/test.yml/badge.svg)](https://github.com/iray-tno/envarly/actions/workflows/test.yml)
[![Security](https://github.com/iray-tno/envarly/actions/workflows/security.yml/badge.svg)](https://github.com/iray-tno/envarly/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows%2010%2F11-blue.svg)](https://github.com/iray-tno/envarly/releases)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-yellow.svg)](https://tauri.app)
[![UI: Hozo](https://img.shields.io/badge/UI-Hozo-8a63d2.svg)](https://iray-tno.github.io/hozo/)

[English](https://iray-tno.github.io/envarly/) | [日本語](https://iray-tno.github.io/envarly/ja/) | [简体中文](https://iray-tno.github.io/envarly/zh-cn/) | [繁體中文](https://iray-tno.github.io/envarly/zh-tw/) | [한국어](https://iray-tno.github.io/envarly/ko/) | [Русский](https://iray-tno.github.io/envarly/ru/) | [Tiếng Việt](https://iray-tno.github.io/envarly/vi/) | [Español](https://iray-tno.github.io/envarly/es/) | [Português (Brasil)](https://iray-tno.github.io/envarly/pt-br/) | [हिन्दी](https://iray-tno.github.io/envarly/hi/)

A Windows environment variable manager that shows you exactly what will change before anything touches the registry.

![Envarly walkthrough: fixing a broken PATH entry, staging the change, and reviewing the diff before applying it](docs/walkthrough.gif)

## Install

```powershell
winget install Envarly.Envarly
```

Or download the installer, MSI, or portable ZIP from [Releases](https://github.com/iray-tno/envarly/releases). Windows 10 / 11.

## Features

- **Stage, review, apply** — edits are staged first; the apply dialog shows an ordered diff (PATH entry by entry), and the registry is written only when you confirm. Apps started afterwards from the Start menu or Explorer see the new values (`WM_SETTINGCHANGE`). Apps already running, terminals and editors included, keep their old environment until restarted, and so does anything they launch; after applying, Envarly offers a one-line command that refreshes an open terminal in place (`envarly shell-sync`).
- **PATH and list editing** — drag to reorder PATH, PATHEXT, and any `;`/`,` list; flags missing directories and unresolvable `%VAR%` references; multi-step undo.
- **Terminal profiles** — open Profiles from the header or Ctrl+K, select variables and edit the TOML file. Copy the use or off command into PowerShell, Git Bash or cmd to switch or restore that terminal’s environment. Profiles are stored in plain text.
- **Check command** — find which `PATH` entry a command resolves to, and which copies it shadows.
- **Process inspector** — pick a running app to see which variables it still has old values for, read-only (also `envarly process diff`).
- **Terminal profiles** — switch a set of variables in one terminal (a JDK, proxy on and off) from a plain TOML file, and switch back; nothing is written to the registry (`envarly profile`).
- **Snapshots** — save named, DPAPI-encrypted snapshots; compare them or restore one.
- **External change detection** — notices registry changes made by other programs, including while Envarly was closed, and lets you accept or revert each one.
- **Secret detection** — recognizes API keys and tokens (35+ formats) by name and value, masks them in snapshot and external-change diffs, and warns before exporting them.
- **Import / export** — `.json`, `.reg` and `.env`, plus PowerShell, DSC v2/v3, and Ansible exports.
- **System and other accounts** — restart elevated to edit System variables, or another local account's variables.
- **CLI** — read with `get`, `list`, `export`, `doctor`, `check`; change with dry-run-by-default `import`, `set`, `delete`, `path`, `snapshot restore`; refresh or inspect terminals with `shell-sync` and `process`. Text output masks secrets.
- **10 languages** — English, 日本語, 简体中文, 繁體中文, 한국어, Русский, Tiếng Việt, Español, Português (Brasil), हिन्दी, including descriptions of ~160 common variables.

## Privacy

No telemetry. The app's only network request is a daily check of the GitHub Releases API for a newer version. (The [landing page](https://iray-tno.github.io/envarly/) uses web analytics; the app does not.)

## CLI

Run from an existing terminal. Write commands print the diff and change nothing unless you pass `--apply`.

```sh
envarly get PATH --scope user
envarly list --scope system --format json
envarly list --show-secrets                      # text output masks tokens/passwords as ******** by default
envarly export --format reg --output backup.reg   # also json, dotenv, ps1, dsc-v2, dsc-v3, ansible
envarly import backup.json                       # dry run: prints the diff
envarly import backup.json --strategy replace --apply
envarly import .env --format dotenv --scope user  # .env has no scopes: pick one
envarly set JAVA_HOME C:\jdk21 --scope user --apply
envarly delete OLD_VAR --scope user --apply
envarly doctor                                   # the GUI's diagnostics; exits 2 if any need attention
envarly doctor --format json
envarly check node                               # which node.exe runs, and what it shadows
envarly check "C:\tools\node.exe"                # exits 1 unless this exact file runs
envarly path list                                # effective PATH: System, then User
envarly path add C:\tools --scope user --apply   # no-op if an equivalent entry is there
envarly path remove "%LOCALAPPDATA%\old\bin" --apply   # removes every equivalent spelling
envarly path clean                               # dry-run: drop missing and duplicate entries
envarly path dedup --scope system --apply        # keep the first of each duplicate
envarly snapshot create "before installing X"    # the GUI's encrypted snapshots
envarly snapshot list
envarly snapshot diff latest                     # what changed since the newest snapshot
envarly snapshot restore latest --apply          # undo the last apply (dry-run without --apply)
envarly shell-sync --shell pwsh | Out-String | Invoke-Expression   # refresh this terminal
eval "$(envarly shell-sync --shell bash)"                       # same in Git Bash
envarly profile new java21 --from JAVA_HOME     # a TOML file to edit: [set], unset, [path] prepend/append/remove
envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression   # apply it to this terminal
envarly profile off --shell pwsh | Out-String | Invoke-Expression          # put the terminal back
envarly process list code                       # find a running process by name or PID
envarly process diff 12345                       # which registry changes that process has not picked up
envarly --demo                                   # GUI with fixture data; nothing is written
```

## Built with

[Tauri v2](https://tauri.app) and Rust for the backend; React 19 and TypeScript for the UI, rendered with [Hozo](https://iray-tno.github.io/hozo/) — a Rust-powered, accessibility-first UI compiler for React and React Native — and Tailwind CSS v4.

## Development

```sh
mise install && npm install   # Node 22 and Rust stable via mise
npm run dev                   # app with hot reload
npm test                      # Vitest; cd src-tauri && cargo test for Rust
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow (tests, Storybook, linting, releases) and [DESIGN.md](DESIGN.md) for architecture and the security model. Components are browsable in [Storybook](https://iray-tno.github.io/envarly/storybook/).

## License

MIT — see [LICENSE](LICENSE).
