# Contributing

Bug reports, fixes and ideas are welcome, in English or Chinese. Open an issue before a large change so we can agree on the shape first.

## What tessera takes on

A feature belongs here when it changes an outcome for the person at the terminal: it prevents a loss, saves time or tokens, or makes something visible that Claude Code hides. Features that only display numbers already shown elsewhere (Claude Code's tasks list, `/workflows`, the status line) do not.

New features ship behind an option in `.claude-plugin/plugin.json`, listed in `hooks/features.ts` so `/tessera setup` can switch them. A feature that is off registers no hooks and no timers.

The words features and docs use, in English and Chinese, are fixed in [GLOSSARY.md](GLOSSARY.md): look a term up there before naming something, and add a new one there first.

## Layout

| Path | What |
| --- | --- |
| `hooks/register.tsx` | The hooks module: settles the session and registers each feature's hooks |
| `hooks/*-hooks.ts` | A feature's hooks and the functions that touch `$`: `guard-hooks`, `paste-hooks`, `cache-hooks`, `prompt-log-hooks`. Each exports `configureX(options)` and its hooks as typed constants (`Hook<'tool.call'>`, `MatchedHook<'ui.render', { component: 'AbovePrompt' }>`), and `register.tsx` makes every `on()` call: the engine follows `$` only into functions of the same file, and the directory's validation follows `on` only in the file it was given to, so neither crosses an import. A plugin has one hook per event without a matcher (`session.start`, `prompt.submit`, `turn.complete`); a module needing another adds a matcher. Work on `$` that has to run inside one of `register.tsx`'s own hooks (drawing a row, a `/tessera` subcommand) is a function in `register.tsx`, with any state it touches declared there too |
| `hooks/session.ts` | What the session settles (language, the person's voice, the environment), read by every feature module |
| `hooks/*.ts` | Pure logic, tested without the engine: `guard`, `hans`, `glossary`, `encoding`, `edits`, `carry`, `fold`, `mask`, `cache`, `update`, `platform`, `voice`, `inbox`, `peek`, `paste`, `prompt-log`, `features`, `i18n`, `png`, `raster` |
| `hooks/markdown.ts`, `render.tsx`, `theme.ts`, `presets.ts`, `mermaid.tsx`, `rtl.ts`, `help.ts`, `help-zh.ts` | Reply rendering, adapted from [prismantis](https://github.com/NahumLitvin/prismantis) |
| `hooks/vendor/` | Generated; rebuild with the command in `.github/workflows/ci.yml`, never edit by hand |
| `types/index.d.ts` | The `$.state` contract |
| `tests/` | `claude plugin test` suites |

## Develop

```sh
claude plugin validate .
claude plugin test .
npx -p typescript@5 tsc -p .
```

`tsc` needs the API types in `.claude-plugin/types/`, which appear after `claude --plugin-dir .` runs once.

To try a change live, disable the installed copy first (`claude plugin disable tessera@og-matcha`), then load the working tree with `claude --plugin-dir .`. Two copies at once draw the same components twice.

### Live check

`claude plugin test` feeds hooks simulated events, and a simulated event can differ from what Claude Code sends: the collapsed-paste preview passed its tests for two releases while it never fired. `scripts/e2e` drives real sessions in a pseudo-terminal, each in a throwaway repository, and reads the screen:

```sh
cd scripts
npm ci
node e2e/run.mjs                 # every scenario
node e2e/run.mjs paste-text      # one by name
E2E_PLUGIN_DIR=/path/to/checkout node e2e/run.mjs   # a branch, before it merges
```

It needs a signed-in `claude` with tessera installed from this working tree, spends a few Haiku turns, and replaces your clipboard. With `E2E_PLUGIN_DIR` it drives that checkout through `--plugin-dir` instead, with the installed copy disabled for those sessions, so a branch is checked before it merges; the two scenarios of the installed copy's own update offers are skipped then. Clipboard scenarios run on Windows only. Run it before a release, and add a scenario with any feature that depends on what Claude Code sends. Screens of failed scenarios land in `scripts/e2e/last/`; `E2E_KEEP=1` keeps every screen, which is how a UI change is compared before and after. Sessions share your Claude Code config, so tessera may draw them in the language you last wrote in: match both languages in checks. A fullscreen launch killed before it reports healthy counts against fullscreen for the whole machine, and two turn it off in your own sessions too (`fullscreenAutoDisabled` in `~/.claude.json`; `/tui fullscreen` fixes only the session it runs in, so delete that key, or set `CLAUDE_CODE_NO_FLICKER=1` under `env` in `~/.claude/settings.json`): let every session you script run a few seconds past its first prompt. The driver sets `CLAUDE_CODE_NO_FLICKER=1` so its sessions stay in fullscreen, where buttons take clicks.

## Rules

- No runtime dependencies. Anything bundled into `hooks/vendor/` must be MIT and listed in `NOTICE`.
- Code, identifiers and comments in English. A comment says why, or records a fact the code cannot show; it does not restate the code.
- Every user-facing string goes through `hooks/i18n.ts` in English and Traditional Chinese.
- Every change comes with a test. Anything visual also needs a screenshot in the PR, with the terminal named.
- Add a line under `## [Unreleased]` in `CHANGELOG.md`.

## Branches and pull requests

`master` is protected: nothing is pushed to it directly, and a pull request merges only once every CI job has passed on the branch with the current `master` underneath it. Work on a branch named `feat/…`, `fix/…`, `docs/…` or `chore/…`, open a pull request, and when the checks are green merge it with a rebase (`gh pr merge --rebase --delete-branch`): history stays linear, and the branch goes away. Commits follow [Conventional Commits](https://www.conventionalcommits.org/). Open an issue for what others can act on or weigh in on: a bug, a design decision, a request. A small change needs no issue, only the pull request.

In the maintainer's own setup the working tree at `master` is the installed copy, so a branch lives in a separate `git worktree` and `master` moves only by `git pull --ff-only` after a merge. The e2e runs against the branch with `E2E_PLUGIN_DIR` before the merge, and against the installed copy after it.

## Releases

Versions follow [Semantic Versioning](https://semver.org/). Before 1.0, a release with new features or changed options bumps the minor version (0.2.0) and a release with fixes only bumps the patch (0.1.2). Changes collect under `## [Unreleased]` and ship together: a release is cut when a set of features is done, or sooner for a fix that blocks people. Existing installs update only when the `version` in `plugin.json` changes, but a new install takes whatever is on `master`, so `master` must always be releasable.

`node scripts/check-sync.mjs` runs in CI and fails when a feature lacks its option or README rows, a hooks module is missing from the layout above, or the marketplace entry or GitHub description differs from `plugin.json`. Before a release, also check by hand what it cannot:

- `node e2e/run.mjs` passes in `scripts/`.
- Both READMEs describe current behavior, commands and footprint; `SECURITY.md` lists every file read and process run.
- `docs/demo.gif`, `docs/banner.svg`, the social preview and `/tessera demo` in both languages (`hooks/help.ts`, `hooks/help-zh.ts`) show nothing removed.
- The GitHub topics still fit.
- The token table in both READMEs still holds: re-measure with the `cost-*` scenarios in `scripts/e2e/scenarios.mjs` when a feature adds to the context.

Bump the version in `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` and turn `[Unreleased]` into the new version in `CHANGELOG.md` in a pull request; once it is merged, push a `vX.Y.Z` tag at the merged commit, then move the `stable` branch to it (`git push origin vX.Y.Z^{commit}:refs/heads/stable`). The release workflow checks the versions agree and publishes the notes.

## Anthropic's directory

tessera is submitted to [Anthropic's directory](https://claude.ai/directory) from the owner's account, tracking the `stable` branch, so the directory sees releases only. Each new commit on `stable` is validated and scanned there and, once published, reaches the people who added tessera on claude.ai as `tessera@synced`. The directory's validation reads the hooks module statically, with rules beyond `claude plugin validate`; keep them so a release does not fail there:

- `on()` is called only in `register.tsx`, and `$` is passed only to functions declared in the same file. A feature module exports `configureX(options)` and its hooks as typed constants (see Layout).
- A `$.config.set` call writes one literal object: `{ key: 'tessera.<option>', value: to }`. No computed key, no shorthand member.
- Every hook event must be on the directory's list. `prompt.autocomplete` is not yet, which is why the `/tessera` typeahead is out.
- In a file that declares a hook, the directory reads the name of the hook's first parameter as the engine everywhere in the file: no `_` placeholder elsewhere when a hook takes `(_, e, next)`. In a `.tsx` file nothing else may be named `h` or `Fragment`.
- No invisible character in the source (write it as a `\u` escape), no credential-named constant beside a URL, no download command in a fixture, no credential-named shell variable written out in any text (the directory reads one as the plugin reading it), and no file in the plugin that looks up a credential.
- `.claude-plugin/icon.png` is the listing icon, taken once at the first submission.

Policy holds that stay and a reviewer reads: the minified `hooks/vendor/` bundles, commands run with arguments the directory cannot read in full (`git -C`, the clipboard readers, the image viewers; all named in the README section "What it does on your machine" and in SECURITY), the `types` field, and the name's closeness to another listing.
