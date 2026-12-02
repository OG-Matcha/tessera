# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.10.0] - 2026-12-02

### Changed

- For the directory's review: the junction check before a recursive delete on Windows walks the folders through Claude Code's file listing instead of running `cmd /c dir /AL /S /B`, so tessera starts no `cmd` shell; past 5,000 folders or 8 seconds it reminds as before. The slash-command hook of the prompt log is written in `register.tsx` and passes every command on unchanged. In VS Code on Windows, "original" opens the system viewer, since `code` there runs only through `cmd`.
- `hooks/vendor/` ships unminified: Prism and beautiful-mermaid are rebuilt from their npm sources by the new `scripts/build-vendor.mjs` (with the label-gap fix the old bundle carried), fflate's inflate is unminified, and the OpenCC table is split into short lines. Behaviour is unchanged.
- The READMEs' "What it does on your machine" lists every program tessera runs and why, the settings and environment variables it changes, what it sends where, and the tool calls it changes or answers. SECURITY.md says `/tessera setup` writes tessera's own options.

### Removed

- Watch background work (`backgroundWatch`, `backgroundQuietMinutes`): the row above the prompt after ten quiet minutes of a background command is gone, with both options. It added a row more often than it found a hung command.

## [0.9.0] - 2026-10-30

### Added

- Prompt log (`promptLog`, on by default): `/tessera log` opens a pane beside the fullscreen transcript listing the prompts you sent in this session, newest first, slash commands, pastes and Remote Control prompts included. Enter scrolls the transcript back to one and lights it for a second; **f** puts it back in the prompt; a green dot marks the prompts on screen. Kept in memory only; `/clear` empties it.
- Secrets masked (`maskSecrets`, on by default): API keys, tokens, private keys, URL passwords and values given to a secret-sounding name in a tool's result are replaced with `••••••••` before Claude reads it, before it goes into the transcript and on screen, with a note after the result that tells Claude and one toast per session that tells you. Code (`process.env.NAME`, shell variables like `${VAR}`), placeholders and a result the tool reported as an error are left as they are.
- Cache clock (`cacheClock`, on by default): when the prompt cache is about to go cold (ten minutes left; `cacheClockMinutes` moves it, 60 keeps the row up from the end of every turn), one dim row above the prompt counts the minutes down and says what the next message re-caches once it is cold; nothing while a turn runs. An hour on a subscription, five minutes on an API key, told apart by the rate-limit windows.
- The files a shell command changed, which Claude Code 2.1.296 draws whole under the command's output, fold like edits: one row per file with its counts, up to `diffLines` lines of its diff, and one expand button; the command's own output stays as the engine draws it. Short changes stay whole, as an edit's do.

### Changed

- The quiet background rows no longer pile up: however many background commands are quiet, the band shows one row, naming up to three; **ask Claude** asks about them all, **ignore** drops the row, and so does the next message you send, since you have seen it. A command that writes again and falls quiet again is said again.
- `diffLines` `0` now makes each edit one line: the added and removed counts (`+73 -19`) and the expand button sit on the edit's own tool row, and the result block below draws nothing. A file Write creates counts its lines. With tool rows off, the result keeps its own counts row.

### Fixed

- A `graph LR` or `flowchart LR` whose drawing came out wider than the terminal (six boxes with Chinese labels take over a hundred columns) was left as code. It is now laid out top down and drawn; only a diagram that fits neither way stays code.
- The image preview above the prompt could show other, older pictures than the ones pasted. A session resumed in another directory, or one whose working directory changed, keeps a paste folder under each project, each numbering from 1, and the preview took `#8` from the first folder it found. It now takes each image from the folder it was written to last (the working directory's folder when the times tie), notices a paste that lands in a new folder, and draws a file written over again afresh.
- Carry-over offered a running session's open tasks to every other session opened in the same repository once that session's task list had gone two hours without a change, and dismissing them only lasted until the running session wrote its record again. The two-hour rule now applies only when Claude Code's registry of running sessions cannot be read; a session the registry lists keeps its items, however old its record.

## [0.8.5] - 2026-10-12

### Added

- `diffLines`: how many lines a folded edit diff shows (8 unless set, up to 40). `0` folds every edit, long or short, to one row: the added and removed counts and the expand button, for a transcript that only says which file changed and by how much.

### Fixed

- In a session with rows under a speaker label (a teammate's message, a task notification, a stop hook's or an away summary), tessera stopped drawing tool rows and folding diffs: such a row reports itself expanded whenever its body fits, and tessera took that for the ctrl+o transcript. Only the person's own prompts tell the view now.
- The tree guard's preview of a `git clean` could delete what it meant to list. It dropped one `f` of `-ff` and the pattern after `-e`, so `git clean -ffdx -e .env` was previewed as `git clean -fdx -e -n`: git read `-n` as the pattern and removed every untracked and ignored file, `.env` included, before the reminder showed. The preview now keeps only the options that narrow or describe a clean (`-d`, `-x`, `-X`, `-q`, `-e <pattern>`, `--exclude`), drops every spelling of force and interactive, and runs with `clean.requireForce` pinned on, so git refuses rather than deletes if an option is read wrong.

## [0.8.4] - 2026-10-11

### Changed

- `plugin.json` names the links Anthropic's directory shows on a listing: the README as documentation, GitHub issues as support, the new `PRIVACY.md` as the privacy policy and the MIT license as the terms. The directory had taken the first issue link in the README (a Claude Code issue) for support and a docs link for documentation.

## [0.8.3] - 2026-10-11

### Added

- `/tessera record`: record mode for a screen that is recorded, streamed or shared. In what tessera draws (replies, your prompts, tool rows, folded diffs, paste previews), API keys and tokens by their issuer's prefix, `Bearer` headers, passwords in URLs and in `PASSWORD=` lines, private key blocks, emails and phone numbers show as `••••`, with a status line under the prompt while it is on; `/tessera record` again, or `record off`, turns it off and redraws. Screen only: the transcript, what Claude reads and `/tessera copy` are unchanged. What Claude Code draws itself (tool results, permission dialogs, the prompt box) is not masked.
- A listing icon for Anthropic's directory (`.claude-plugin/icon.png`).

### Changed

- For the directory's validation, which follows `$` and `on` only inside the file they were given to: each feature module (`guard-hooks`, `paste-hooks`, `background-hooks`) now exports a `configure` function and its hooks, and `register.tsx` makes every `on()` call; the setup pane writes each option by its own literal key; the RTL character classes are written as `\u` escapes (one range ended in an invisible U+FEFF). No behaviour changes.
- The GitHub description check moved out of `scripts/check-sync.mjs` into the CI workflow, with `gh`, so no file in the plugin looks up a credential.

### Removed

- The `/tessera` typeahead (suggestions after `/tessera ` and a letter): it hooked `prompt.autocomplete`, which Anthropic's directory does not yet list as an event and refuses a submission for. `/tessera` still prints every subcommand. It comes back when the directory's list carries the event.

### Fixed

- The carry-over store kept a record for every repository a session ever ran in, read whole at every access; a machine that runs the e2e made eighty of them in a day. Only the newest thirty repositories are kept, pruned when a session starts; the one in use always stays.
- The tree guard placed a recursive delete from a `cd` only at the very start of the command, so `make && cd .. && rm -rf repo` was judged inside the session directory and passed, though it deletes the session directory itself; a delete is now placed where every `cd`, `pushd` or `Set-Location` before it in the chain leads, or at its own `git -C`.

## [0.8.2] - 2026-10-11

### Fixed

- One reminder per call across every guard: an unquoted heredoc beside a discard, or an encoding reminder beside a session reminder on one edit, each took a resend of its own (up to four sends of one command, each reminder saying the next send goes through). The shell reminder is keyed by the command alone, so a junction listing that times out on one send and not the next does not change the key.
- After a `/clear`, or a `/resume` typed in the session, the ended conversation's edits were another session's to the new one (and after a hot reload too), and the note of the variables tessera set was left under the old id. Once the new conversation's id is in place, both records are re-keyed to it. The note is kept per session, so two sessions at once do not overwrite each other's.
- An edit the tool reported as failed (old string not found, a refused permission) was noted as made for the session guard.
- A discard of a quoted path with a space (`git checkout -- "my file.ts"`) was never reminded about and never stashed. A bare lower-case drive (`Remove-Item -Recurse d:`) is a drive root like `D:`. `${env:USERPROFILE}` and `%HOMEDRIVE%%HOMEPATH%` are the home directory. A CRLF command's first line no longer carries its carriage return into the background-watch row and the stash message.
- The carry-over key is looked up per call again, so a session that changes directory records its tasks under the new repository; `session.end` still uses the last value, inside its short bound.
- Carry-over missed the previous session's open tasks whenever `/exit` ended it: Claude Code seldom delivers `session.end` to a mod at exit (its debug log shows the exit with no dispatch), so the ended mark tessera writes there was mostly never written, and the next session in the repository took the record for a live sibling's. Whether a session is still running is now read from Claude Code's own registry of running sessions (`~/.claude/sessions/*.json`, written at start and swept at exit), once at start; the ended mark and the two-hour stale limit remain the fallback when it cannot be read.

## [0.8.1] - 2026-10-11

### Fixed

- On Windows outside Git Bash, where `HOME` is unset, a recursive delete of `~`, `$HOME`, `%USERPROFILE%` or `$env:USERPROFILE` was looked up under the working directory and passed; the home directory is read from `USERPROFILE` too. `rm -rf /c` (the C: drive as Git Bash spells it) was taken for a cmd switch and never checked, and a root, home or working directory spelled in another case was not itself; Windows paths now compare without case.
- A delete behind `cmd /c "..."` with its command quoted as one word, `cmd //c` from Git Bash, `rmdir /s/q` with its switches joined, `sudo` or `VAR=value` before the command, and a trailing `/*` (`rm -rf ~/*`, `rm -rf /*`) were not seen by the tree guard.
- A `<<` in a message (`git commit -m "see << note"`) was read as a heredoc with no end, so every line after it went unjudged by all the shell guards; a `<<word` with no line equal to word after it is not a heredoc. A body fed to `sudo bash`, `/bin/sh`, `pwsh -` or `powershell` is read as commands, as one fed to `bash` already was.
- Two hits of one rule in a command (`git reset --hard && git checkout -- a.ts`, two database resets) could never be answered: each resend met the next hit, and with stash-before-discard on, stored a stash each time. Hits of several rules took a resend each. Every reminder a command earns is now one reminder, answered by one resend.
- The database guard did nothing while the tree guard was off, and the session guard did nothing when it was the only guard on.
- On Windows the junction listing before a recursive delete ran `cmd /c dir ... <path>`, which reads its line again, so a path holding `&` or `|` would have run what follows it before the call was approved; such a path is left unlisted and reminded about instead. The preview before `git clean` puts `-n` last, so a `--no-dry-run` among the arguments cannot turn it into the delete.
- An `Agent` prompt written with CJK `\u` escapes is refused like a task or question; the docs said prompts were covered. `./bin/rails db:drop` counts as a database reset.
- The background watch took only a command sent with `run_in_background`; one Claude Code moved to the background itself, when it outlived its timeout or the person pressed ctrl+b, was never watched. A task stopped with `TaskStop` was still watched and later reported as quiet. With carry-over off, a `/clear` left the cleared conversation's tasks watched, so their rows reached the fresh one. Under `CLAUDE_CODE_TMPDIR` the task folder is also looked for in a `claude` or `claude-<uid>` folder below it.
- The session guard keyed a Windows path by its case, so `C:\w\a.ts` and `c:/w/A.ts` were two files; after a `/clear` the cleared conversation's own edits counted as another session's; an edit another plugin denied was noted as made; and entries older than 30 minutes stayed in the store until the next write. Windows paths are keyed without case, the cleared conversation's ids are its own, only edits that went through are noted, and the log is pruned when read.
- The variables tessera set (`CLAUDE_CODE_ENABLE_TODO_TOOLS`, `PYTHONUTF8`) were noted across processes, so a later session with the option off unset a value the person had set themselves. The note carries the session id, and only that session reads it.
- The marketplace is recognised under `ssh://git@github.com/...`, a `#ref` suffix and the raw `marketplace.json` URL too, so the update and move offers are not lost for those installs.
- After a discard of some files (`git checkout -- <path>`, `git restore <path>`), `git stash pop` refuses while the other changes are still in the tree; the toast and the docs say to use `git checkout stash@{0} -- <file>` then.
- The README said the Desktop app draws the previews and the bands above the prompt; those are terminal-only, and the Desktop app draws the themed replies and folded diffs with its own elements. It also said the encoding reminder names the file's encoding, where it names UTF-16 or a legacy code page, and left `git stash create` and `git stash store` out of the commands tessera runs.

## [0.8.0] - 2026-10-10

### Added

- Watch background work (`backgroundWatch`, on): when a command Claude runs in the background writes nothing to its output file for ten minutes (`backgroundQuietMinutes`), a row above the prompt says so, with **ask Claude** to fill the prompt box with a request to check the task and **ignore** to drop it. A hung command otherwise reports nothing, and nobody looks until the person asks. The row goes when the task's own notification arrives.
- The tree guard refuses a recursive delete of the root, a drive, your home directory (`~`, `$HOME`, `%USERPROFILE%`), or the directory the session works in or one above it. No task Claude runs needs one, so this is a refusal, not a reminder.
- Stash before discarding (`stashBeforeDiscard`, off): when a discard the tree guard reminded about is sent again, the tracked changes it throws away go into `git stash` first, so `git stash pop` brings them back. Off until it has been watched in use, since it writes into the repository's `.git`.
- Database guard (`guardData`, on): a reminder once before a command that throws a database or its volumes away (`prisma migrate reset`, `supabase db reset`, `rails db:drop`, `artisan migrate:fresh`, `docker compose down -v`, `docker volume rm`, `dropdb` and their kin), saying to go ahead for a development database and to ask the person for anything shared. The same command sent again goes through.
- Encoding guard (`guardEncoding`, on): before Claude edits an existing file of up to 1 MiB whose bytes are not UTF-8 (Big5, Shift-JIS, GBK, EUC-KR, UTF-16), tessera reminds once that Claude Code reads and writes files as UTF-8 and would rewrite the text as replacement characters (anthropics/claude-code#7134), and suggests converting the file first. The same edit sent again goes through, and the file is not checked again that session.
- Session guard (`guardSessions`, on): before Claude edits a file that another Claude Code session on this machine edited in the last 30 minutes, tessera reminds once that the other session may still be working in it, so Claude reads it again first or asks the person; the same edit sent again goes through. The path, time and session id of each file Claude edits stay in tessera's plugin store for 30 minutes; sessions without tessera, and your editor, are not seen.
- Python in UTF-8 (`pythonUtf8`, on): on Windows, tessera sets `PYTHONUTF8=1` for the session unless you set it yourself, so the Python that Claude runs reads and writes files and the console in UTF-8 rather than the system code page, where Chinese, Japanese or Korean text fails with `UnicodeEncodeError` or prints as `?`. Python itself switches to this default in 3.15 (PEP 686).

### Removed

- Resume after limits (`resumeAfterLimit`). It never ran: it listened on a classic hook event, which Claude Code does not deliver to plugins a person installs. Claude Code 2.1.296 itself now continues at the reset ("Usage limit reached · continuing automatically at …"), so there is nothing left for tessera to add.

### Changed

- The marketplace is named `og-matcha`, so the install is `tessera@og-matcha`. Another Claude Code plugin is also called tessera with a marketplace of the same name, and Claude Code keeps one marketplace per name, so the two could not be added side by side. An install made as `tessera@tessera` keeps running but no longer updates; the README says how to move it, and tessera says so once above the prompt. Option values stay with the install ID, so they are picked again after the move.

### Fixed

- Wrapping a long Chinese or Japanese paragraph measured every candidate line from its start, so a reply of a few thousand characters took about 150 ms to lay out, on every streamed piece of it. The text is measured once and each line's width is a subtraction: the same paragraph takes a few milliseconds.
- A second terminal in the same repository offered the first one's task list as unfinished while the first was still working on it, and dismissing the offer dropped the first one's record. A session is offered only once it has ended, or after two hours without a change when it never said so.
- A pasted image was decoded and kept as pixels for the session (a 4K paste is 33 MB), and a file the decoder cannot read was decoded again every quarter second. The thumbnail is kept instead, and an unreadable file is tried once.
- The tree guard read a heredoc's body as commands, so a commit message that mentioned `git reset --hard` was refused while agents ran; the body is left out, unless a local shell reads it (`bash <<'EOF'`), and a herestring or a `<<` inside `$(( ))` is not taken for one.
- On Windows, a Git Bash path (`/c/w`, `~/w`) given to a recursive delete or `git -C` was looked up as written and never found, so the link and main-tree checks passed it; it is read as the file system spells it. The junction listing's "no link" answer was read from its English message, so on a Windows in another language every recursive delete was reminded once; the exit code is read instead. `git -c key=value` was read as `-C` and sent the guard's git reads to the wrong directory, and options before the verb (`--no-pager`, `-c`) hid it; only `git commit -a` or `--all` counts as staging everything, not `-m "add a test"`.
- On macOS and Linux, `rm -rf` of a directory holding a symlink was refused, though rm and git there unlink a symlink without entering it; only a target that is itself a link is refused now. On Windows, where `rmdir /s` and git follow a junction inside the tree, the junction listing is kept, and a listing that does not finish in time is a reminder rather than a pass.

- While agents run, the tree guard did nothing when Claude ran git from a subdirectory of the repository: git reports the repository's `.git` as an absolute path and the shared one as a relative path, and the two were compared as text. Both are resolved first.
- Two different calls reminded one after the other each go through when sent again; before, the second reminder forgot the first, so the first call was refused again. A reminder lapses after ten minutes.
- CJK written as `\uXXXX` escapes into a code file that also holds CJK text is a reminder, not a refusal: a regex or a test of an escaper can mean the escape. Prose files and prompts are still refused.
- A path with "hans" inside a name (`C:/Users/Hansen/`, `johansson/`) no longer turns the Traditional Chinese guard off for that file; only a `zh-Hans`, `zh-CN`, `hans` or `chs` segment does.
- A bare URL in a reply ends before the Chinese, Japanese or Korean text and punctuation that follows it (`https://example.com/docs就知道。` links `/docs`), while CJK after `/`, `=`, `#` or `%` stays part of the link (`zh.wikipedia.org/wiki/中文`).
- A guard's refusal still goes out when its toast fails; the toast for a reminder says tessera asked Claude to confirm, and only a hard refusal says blocked.
- Feature descriptions say which guards remind once and which refuse; the diagram hint is described as about 300 tokens once per context, as the README measures it; the `/tessera` command description names setup and peek; the help screen says `/reload-plugins`.
- On Linux and macOS, paste previews no longer stop at startup when `id -u` cannot run; they stay off for that session.
- At exit, the session was marked as over only after a git lookup, inside the short time Claude Code gives `session.end`, so on a busy machine the mark was lost and the next session in that repository was offered nothing. The repository key is kept from the start, and the end only writes.

## [0.7.0] - 2026-10-09

### Added

- The tree guard reminds once before a git command throws away uncommitted work: `git reset --hard`, `git checkout -- <paths>`, `git checkout .` or `-f`, `git restore` of the working tree, and `git clean -f`. It names the files that would be lost, as git lists them, and suggests committing or stashing first; the same command sent again goes through, and a command with nothing to lose is never stopped.

### Fixed

- A line break inside a Chinese or Japanese paragraph, quote or alert no longer shows as a space when the lines are joined; between Latin words it still does.
- Other mods' rows above the prompt (Token Weather, Next Steps and the like) and tessera's own carry-over and update offers disappeared while a paste preview showed; they now draw under it.
- Tool group rows leave out ToolSearch, which only loads other tools (`Ran 2 commands`, not `Used 1 ToolSearch, ran 2 commands`).

## [0.6.3] - 2026-10-09

### Fixed

- Chinese and Japanese text in replies, quotes, alerts, lists, table cells and your own prompts breaks between characters. The terminal breaks lines only at spaces, so a long run of Chinese after an English word moved whole to the next line and left the word alone above it (`● HTTP`, then the sentence). Closing punctuation never starts a line. The `/tessera setup` descriptions wrap the same way and keep their indent.
- A folded diff marks with `⋮` where it leaves lines out between two it shows, and where a new hunk starts. A rewritten block showed its first three removed lines, then its first three added ones, then the context after it, as if they were adjacent.

## [0.6.2] - 2026-10-09

### Fixed

- The ctrl+o transcript and `--verbose` showed edit diffs folded and tool rows compact, so there was no way to read a long diff whole. Both are left to Claude Code there, and the normal view folds again when ctrl+o closes.
- Tool rows speak the interface language (`執行 1 個指令 · 1 個失敗 · 最後：…`, `編輯 src/a.ts`); they were English in Chinese sessions.
- `/tessera inbox` and `/tessera peek` drew their first line broken: Claude Code prefixes a plugin's answer with `tessera: `, which shifted every column of the inbox table one place and left a peeked file's `### name` heading as text. tessera drops its own prefix before drawing; the command echo above still says whose output it is.
- The inbox table's headers were Chinese in every language; they follow the interface language now.
- Copy buttons are named in the interface language (`⧉ 複製`, `⧉ 複製回覆`, `⧉ 文字圖`); they were English next to Chinese fold and carry-over text.
- `/tessera` help, its argument hint in the command menu and the `/tessera demo` command table now list `setup`, `peek <file>` and `copy prompt`; they had been left out since those commands were added.

## [0.6.1] - 2026-10-09

### Fixed

- A folded diff shows the unchanged lines that touch a change, so the line before an edit is the one right above it; it showed the first line of the context, which made lines look skipped.
- A list's copy button sits beside its first item, as a quote's does, instead of floating on a line of its own above the list.
- Tool rows name a file by its path from the session directory (`Edited src/a.ts`), as Claude Code's own rows do. They showed the absolute path the model passed, which ran out of room before the file name.
- The toast a guard shows names its rule in your language (`tessera 已攔下：強制推送`, not `force push`). The reason the model reads stays in English.

## [0.6.0] - 2026-10-09

### Added

- The tree guard reminds once before a force push to `main` or `master` (`--force`, `-f`, `--force-with-lease` or a `+` refspec; with no branch named, the current one), since it rewrites history others build on. The same command sent again goes through.
- A one-time reminder above the prompt when tessera was installed from GitHub and its marketplace has auto-update off, the Claude Code default for third-party marketplaces. It names the marketplace and the steps; **open /plugin** fills in the command, **not now** dismisses it. It reads your settings and writes nothing.
- The READMEs carry a measured token table: what each feature adds to the context or to separate model calls, and when.
- Fold long diffs (`foldDiffs`, on by default): an Edit or Write result over 12 diff lines shows up to 8 lines, the first of what was removed and of what was added, with the counts and an **expand** button, so one large edit no longer fills the screen. ctrl+o and `--verbose` show diffs whole, and what Claude reads is unchanged.

### Changed

- `agentModel: auto` sends Haiku the first 2,000 characters of an agent's task instead of 4,000: the difficulty shows in the description and opening, and a long CJK prompt cost up to twice the tokens.

### Fixed

- The feedback inbox's `inbox_fixed` tool failed every call: it answered with a whole MCP result object where Claude Code takes the text.

## [0.5.0] - 2026-10-08

### Changed

- The glossary guard (`guardGlossary`) is off by default: it needs a table in the project's `CLAUDE.md` and fits few setups. Turn it on in `/tessera setup`.
- The READMEs sort features into three tiers: the main features, safety nets on by default, and optional ones off by default. The problem table at the top lists only what most people hit.

### Fixed

- Carry over tasks kept offering tasks already done when tessera was reloaded mid-session (`/reload-plugins`, an update): the reloaded module lost the task ids, so later completions went unrecorded. The task list is now kept with its ids and picked back up on reload.
- tessera's own text (the carry-over band, toasts) was English at the start of a session for people who write Chinese on an English system locale, until their first prompt. The language they last wrote in is remembered and used from the start.

## [0.4.0] - 2026-10-08

### Added

- Carry over tasks also works after `/clear`: the fresh conversation offers what the cleared one left open, and no longer records the cleared conversation's tasks as its own.
- `agentModel: auto`: an Agent call with no model, for a general-purpose agent, gets haiku, sonnet, opus or fable picked from its task by one Haiku classification, and a toast names the pick. Agent types with their own model are left alone, and a failed classification lets the call through unchanged. `/tessera setup` now turns the feature on as `auto`.

### Fixed

- The reply-language note, sent once per context, stopped holding in long sessions and Claude drifted back to English. It is now sent again whenever Claude's last reply was in another language than the person's own words.

### Changed

- `agentModel` defaults to `auto`. A Workflow script whose `agent()` calls name no model is reminded once under `auto` and runs as written when sent again; `choose` still refuses until each names one.

## [0.3.1] - 2026-10-08

### Changed

- Carry over tasks turns on Claude's task tools for the session (`CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, process only, never written to settings) when the person has not set that variable, since Claude Code leaves them off for Claude 5.x and the feature had nothing to keep there.
- The Chinese `/tessera demo` no longer shows the Workflow desk, removed before 0.1.0, in its table and flowchart; the plugin description mentions text previews and carry-over.

## [0.3.0] - 2026-10-08

### Fixed

- Collapsed pasted text (`[Pasted text #n +N lines]`) now shows its first lines above the prompt. Claude Code sends no edit event for a collapsed paste, so the preview never appeared outside tests; the text now comes from the clipboard, read once per paste, and is shown only when its line count matches the placeholder.

### Added

- Carry over tasks (`carryOver`, on by default): what a session's task list (TaskCreate, TaskUpdate, TodoWrite) leaves open is kept per repository, and the next session there offers it above the prompt, to continue in the prompt box or dismiss. Claude Code gives Claude these tools by default only on older models; on Claude 5.x they need `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, and without them the feature records nothing.
- Glossary guard (`guardGlossary`, on by default): a table in the repository's `CLAUDE.md` with a column of terms to use and a column of wordings to avoid (`| Use | Avoid |` or `| 用語 | 避免 |`) becomes the project glossary; a file write that brings in an avoided wording is refused once with the term to use. Wordings the file already uses pass, Latin words match only as whole words, and a project without such a table is untouched.

## [0.2.0] - 2026-10-08

### Added

- Traditional Chinese guard (`guardSimplified`, auto by default): while the person writes Traditional Chinese, a write that puts Simplified-only characters or zh-CN software terms (服務器, 默認, 視頻) into a file is refused with the zh-TW forms. Files named for zh-CN, zh-SG or zh-Hans, files already in Simplified, terms the file already uses and lines with kana are left alone; the same call sent again goes through, for intended quotes.
- Heredoc guard (`guardHeredoc`, on by default): a Bash heredoc with an unquoted delimiter whose body holds `${...}`, `$(...)`, backticks or backslash escapes is refused, since the shell rewrites them before the file is written; sending the same command again lets an intended expansion through.

### Fixed

- The plugin and marketplace descriptions no longer mention the Workflow desk, which was removed before 0.1.0.

## [0.1.1] - 2026-10-08

### Fixed

- Chinese, Japanese and Korean category labels on mermaid bar and line charts sit under their bars instead of drifting right.

## [0.1.0] - 2026-10-08

### Added

- Themed replies: tables, headings, Prism-highlighted code, mermaid flowcharts and charts, tool rows and copy buttons, adapted from [prismantis](https://github.com/NahumLitvin/prismantis). Tables and mermaid boxes measure CJK characters, Extension B and later included, as two columns.
- Paste previews: pasted images as thumbnails above the prompt, real pixels where kitty graphics draw (kitty, Ghostty) and quadrant-block cell art everywhere else; an "original" button opens the file in an Orca tab, a VS Code tab or the system viewer. Pasted text the editor collapses to `[Pasted text #n]` shows its first lines ([anthropics/claude-code#23134](https://github.com/anthropics/claude-code/issues/23134)).
- Guards: while agents run, git commands that rewrite the main working tree and `git add -A` are refused; junctions or symlinks to `node_modules`, and recursive deletes whose target holds a link, always are. Korean, Chinese or Japanese written as `\uXXXX` escapes is refused ([anthropics/claude-code#83033](https://github.com/anthropics/claude-code/issues/83033)). Optional: Agent and Workflow calls must name a model; a Workflow script must quote the person.
- Reply language: when the person's own words, pasted material set aside, are Chinese, Japanese or Korean, Claude is asked to reply in that language.
- Prompt cards: a prompt written for another agent or tool draws as a card with a token estimate and a copy button; `/tessera copy prompt` copies it.
- `/tessera peek <file>`: Markdown, CSV, JSON, docx, xlsx and pptx summarized in the terminal.
- Optional client feedback inbox: pasted chat logs become numbered items per repository, and a complaint resembling a fixed item is flagged as a likely regression.
- Optional resume after limits: a rate-limit stop continues the work after the reset ([anthropics/claude-code#13354](https://github.com/anthropics/claude-code/issues/13354)).
- `/tessera setup` switches features on and off; a feature that is off registers nothing. Typeahead for `/tessera` subcommands. English and Traditional Chinese throughout.

### Requires

- Claude Code 2.1.292 or later, the first release with the prompt typeahead event.

[Unreleased]: https://github.com/OG-Matcha/tessera/compare/v0.10.0...HEAD
[0.10.0]: https://github.com/OG-Matcha/tessera/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/OG-Matcha/tessera/compare/v0.8.5...v0.9.0
[0.8.5]: https://github.com/OG-Matcha/tessera/compare/v0.8.4...v0.8.5
[0.8.4]: https://github.com/OG-Matcha/tessera/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/OG-Matcha/tessera/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/OG-Matcha/tessera/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/OG-Matcha/tessera/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/OG-Matcha/tessera/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/OG-Matcha/tessera/compare/v0.6.3...v0.7.0
[0.6.3]: https://github.com/OG-Matcha/tessera/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/OG-Matcha/tessera/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/OG-Matcha/tessera/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/OG-Matcha/tessera/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/OG-Matcha/tessera/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/OG-Matcha/tessera/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/OG-Matcha/tessera/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/OG-Matcha/tessera/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/OG-Matcha/tessera/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/OG-Matcha/tessera/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/OG-Matcha/tessera/releases/tag/v0.1.0
