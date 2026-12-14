# Contributing

## Development flow

All changes go through a pull request — no direct commits to `main`.

```
git checkout -b feat/my-feature   # or fix/, chore/, docs/
# ...work...
git push -u origin feat/my-feature
# open PR on GitHub → CI must pass → merge
```

### When to open an issue first

| Situation | Issue needed? |
|---|---|
| New feature or significant change | Yes — design it before coding |
| Bug that needs investigation | Yes |
| Small fix, typo, dependency update | No — PR is enough |

### Branch naming

| Prefix | Use for |
|---|---|
| `feat/` | New features |
| `fix/` | Bug fixes |
| `chore/` | Tooling, deps, config |
| `docs/` | Documentation only |
| `test/` | Tests only |

### Commit messages

Follow the conventional commits style already used in this repo:

```
feat: add snapshot comparison view
fix(sidebar): secrets chip not showing on first render
chore: update tauri to 2.x
```

### PR checklist

- [ ] `npm test` passes
- [ ] `npm run lint` passes (Biome)
- [ ] `npm run check-version` passes (if version files are touched)
- [ ] `cargo test` passes (if Rust changed)
- [ ] No direct registry writes added outside `commands/env.rs` / `apply_env_changes`
- [ ] New UI is keyboard-navigable and has appropriate ARIA roles

## Hozo

The app and the landing page render with [Hozo](https://iray-tno.github.io/hozo/) (`@hozo/core`, `@hozo/form`, `@hozo/patterns`, compiled by `@hozo/vite`). Desktop Vite, Vitest, and Storybook share `hozo.config.mjs`; `src/index.css` is the token source.

- Layout and text use Hozo primitives (`View`, `Text`, `Paragraph`, `Heading`, `List`, …). `View` defaults to a non-shrinking column flex box, so a plain `div` becomes `View` with `block` / `flex-row` / `shrink` as needed to keep its layout.
- Tailwind still owns dynamic utilities, including `cn()` calls and caller class overrides; Hozo's candidate scan and preflight are disabled. `DYNAMIC_CLASS_NAME_NOT_RESOLVED` warnings for those classes are expected.
- Use a Hozo component for new UI. Three places stay native on purpose: the static `<svg>` icons in `src/components/ui/icons/`, the `Modal` backdrop (it closes on a click, but is not a control), and the `inert` wrapper that measures the `AppHeader` layouts (iray-tno/hozo#2783).
- Give a control a hint with `ui/Tooltip`, not a `title` attribute on an element.
- When migrating, compare the Storybook stories in both themes and keep the interaction tests passing. Generated `*.hozo.css` files are ignored build artifacts.

## Commands

```sh
npm run dev                      # app with Tauri + Vite hot reload
npm run dev:web                  # frontend only; no Windows environment data
npm test                         # Vitest (watch); npx vitest run for a single run
npm run test:storybook -- --run  # Storybook interaction + a11y tests
npm run coverage                 # V8 coverage report
cd src-tauri && cargo test       # Rust tests (MemBackend; also runs on Linux/macOS)
npm run storybook                # http://localhost:6006
npm run lint                     # Biome (lint:fix / format to fix)
npm run check-version            # package.json / tauri.conf.json / Cargo.toml / LP versions match
npm run tauri build              # installers in src-tauri/target/release/bundle/
```

If mise is not activated in the shell, prefix commands with `mise exec --`.

## Releasing

Artifact policy and installer checks are in [docs/distribution.md](docs/distribution.md).

1. On a `chore/release-X.Y.Z` branch, run `npm version minor --no-git-tag-version` (or `patch` / `major`). This syncs `tauri.conf.json`, `Cargo.toml`, `Cargo.lock`, and `lp/src/lib/lpContent.ts`.
2. Regenerate the bundled license list: `npm run gen-licenses`.
3. Open the release PR and merge it.
4. Tag the merge commit and push the tag: `git tag vX.Y.Z && git push origin vX.Y.Z`. The Release workflow builds the NSIS installer, MSI, and portable ZIP into a draft GitHub Release.
5. Write the notes and publish the draft; publishing triggers the WinGet submission.

## CI

| Workflow | Trigger | Jobs |
|---|---|---|
| `test.yml` | Every push / PR | Frontend (Vitest + Storybook) + Rust (cargo test) + version consistency & lint |
| `release.yml` | Tag push `v*` or manual | Windows build (NSIS, MSI, portable ZIP) → draft GitHub Release |
| `pages.yml` | Push to `main` | Landing page, Storybook, and Allure report to GitHub Pages |
| `winget.yml` | GitHub Release published or manual | WinGet manifest update and submission |
| `security.yml` | Weekly (Mon 09:00 UTC) or manual | npm audit + cargo audit |

## Adding or updating translations

Envarly uses `react-i18next`. Each language is one file, `src/locales/<lang>.json`, holding the UI strings and, under `env_desc`, the descriptions of common Windows environment variables. `en.json` is the reference; every key there should exist in the other files.

When adding a new language:
1. Add `src/locales/<lang>.json` with the same keys as `en.json`.
2. Import it and add it to `SUPPORTED_LANGUAGES` and the resources in `src/i18n.ts`, and to the `Language` type in `src/hooks/useI18n.ts`.
3. Add it to the language options in `src/components/AppHeader/AppHeader.tsx`.

## Setting up branch protection

GitHub → Settings → Branches → Add rule → `main`:

- ✅ Require a pull request before merging
- ✅ Require status checks to pass (select `test` workflow)
- ✅ Do not allow bypassing the above settings (optional — uncheck if you want admin override)
