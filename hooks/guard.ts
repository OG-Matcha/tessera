export type Risk = 'tree-rewrite' | 'stage-all' | 'link-node-modules'

// A heredoc: `<<` or `<<-`, a delimiter, quoted or not, and the body from the next line to the line that
// is the delimiter (a trailing \r allowed). `<<<` is a herestring and `<<` inside `$(( ))` a shift, not
// one. Several on one line take their bodies in order. A `<<word` with no line equal to word after it is
// not one (a `<<` in a message or in prose), or the lines after it would go unjudged. `shell` is a body
// fed to a local shell (bash <<'EOF', sudo bash, pwsh -), which is commands, not data.
type Heredoc = { quoted: boolean; bodyStart: number; bodyEnd: number; delimiterLine: number; shell: boolean }

const HEREDOC_START = /(?<![<$(])<<(?!<)(-?)\s*(["']?)([A-Za-z_][\w-]*)\2/g
const inArithmetic = (line: string, at: number) => /\$\(\((?![\s\S]*\)\))/.test(line.slice(0, at))
const LOCAL_SHELL = /(?:^|[;&|]\s*)(?:sudo\s+(?:-\w+\s+)*)?(?:\S*[\\/])?(?:(?:ba|z|da)?sh|pwsh|powershell)(?:\.exe)?\b[^;&|]*$/i

export function heredocs(command: string): Heredoc[] {
  const out: Heredoc[] = []
  const lines = command.split('\n')
  const offsets: number[] = []
  for (let o = 0, i = 0; i < lines.length; i++) {
    offsets.push(o)
    o += lines[i]!.length + 1
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const starts = [...line.matchAll(HEREDOC_START)].filter(m => !inArithmetic(line, m.index))
    let next = i + 1
    for (const m of starts) {
      const strip = m[1] === '-'
      const ends = (l: string) => (strip ? l.replace(/^\t+/, '') : l).replace(/\r$/, '') === m[3]
      let j = next
      while (j < lines.length && !ends(lines[j]!)) j++
      if (j >= lines.length) continue
      out.push({ quoted: m[2] !== '', bodyStart: Math.min(offsets[next] ?? command.length, command.length), bodyEnd: offsets[j]! + lines[j]!.length, delimiterLine: j, shell: LOCAL_SHELL.test(line.slice(0, m.index)) })
      next = j + 1
    }
    i = next - 1
  }
  return out
}

// A heredoc's body is data (a commit message, a file), not commands, so it is left out before a line is
// split, unless a local shell reads it; the `<<` line itself stays.
const withoutHeredocs = (command: string): string => {
  let out = command
  for (const h of heredocs(command).filter(h => !h.shell).reverse()) out = `${out.slice(0, h.bodyStart)}${out.slice(h.bodyEnd)}`
  return out
}

// What may stand before the command word without changing what it does: VAR=value assignments and sudo
// with its flags (a flag's value, as in -u root, is left; a verb that is a user name matches nothing).
const PREFIX = /^(?:[A-Za-z_]\w*=\S*\s+)*(?:sudo\s+(?:-\w+\s+)*)?(?:[A-Za-z_]\w*=\S*\s+)*/

// One shell command line split at ;, &&, || and | so each git call is judged on its own.
const pieces = (command: string) => withoutHeredocs(command).split(/;|&&|&|\|\||\||\n/).map(p => p.trim().replace(PREFIX, ''))

// git with the options that may come before its verb: the ones that take a value (-C <dir>, -c k=v,
// --git-dir <path>) and the flags (--no-pager, -P, --no-optional-locks, --bare).
const GIT_OPTIONS = String.raw`(?:(?:-[Cc]|--git-dir|--work-tree|--namespace|--exec-path|--config-env)\s+(?:"[^"]*"|'[^']*'|\S+)|--[\w-]+(?:=\S*)?|-[A-Za-z])\s+`
const GIT = new RegExp(String.raw`^(?:git|git\.exe)\s+(?:${GIT_OPTIONS})*([^-\s]\S*)(.*)$`, 'i')

export function shellRisks(command: string): Risk[] {
  const risks = new Set<Risk>()
  for (const piece of pieces(command)) {
    const git = GIT.exec(piece)
    if (git) {
      const verb = (git[1] ?? '').toLowerCase()
      const rest = git[2] ?? ''
      if (verb === 'checkout' || verb === 'switch' || verb === 'reset' || verb === 'restore') risks.add('tree-rewrite')
      if (verb === 'stash' && !/^\s+(list|show)\b/.test(rest)) risks.add('tree-rewrite')
      if (verb === 'clean' && /\s-\w*f/.test(rest)) risks.add('tree-rewrite')
      if (verb === 'add' && /\s(-A|--all|\.)(\s|$)/.test(rest)) risks.add('stage-all')
      if (verb === 'commit' && rest.split(/\s+/).some(w => w === '--all' || /^-[a-zA-Z]*a/.test(w))) risks.add('stage-all')
    }
    const links = /\bmklink\s+\/[JD]\b|\bNew-Item\b.*-ItemType\s+['"]?(Junction|SymbolicLink)|\bln\s+-\w*s/i.test(piece)
    if (links && /node_modules/i.test(piece)) risks.add('link-node-modules')
  }
  return [...risks]
}

// A force push to the default branch rewrites history that others and CI build on. Each forced push
// names its destination branches; undefined stands for the current branch, which a push with no refspec
// (or HEAD) sends.
export function forcePushes(command: string): (string | undefined)[] {
  const found: (string | undefined)[] = []
  for (const piece of pieces(command)) {
    const git = GIT.exec(piece)
    if (git?.[1]?.toLowerCase() !== 'push') continue
    const words = (git[2] ?? '').trim().split(/\s+/).filter(w => w !== '')
    const forced = words.some(w => /^(--force(-with-lease)?(=.*)?|-[a-zA-Z]*f[a-zA-Z]*)$/.test(w))
    const refspecs = words.filter(w => !w.startsWith('-')).slice(1)
    for (const spec of refspecs) {
      if (!forced && !spec.startsWith('+')) continue
      const dest = spec.replace(/^\+/, '').split(':').pop() ?? ''
      found.push(dest === 'HEAD' || dest === '' ? undefined : dest)
    }
    if (forced && refspecs.length === 0) found.push(undefined)
  }
  return found
}

// Git calls that throw away uncommitted work: reset --hard (every tracked change), checkout or restore of
// paths, or checkout -f (unstaged changes to them), clean -f (untracked files). A plain checkout of a
// branch is left out: git itself refuses it when it would overwrite changes.
export type Discard = { verb: 'reset' | 'checkout' | 'restore' | 'clean'; args: string[] }

export function discards(command: string): Discard[] {
  const found: Discard[] = []
  for (const piece of pieces(command)) {
    const git = GIT.exec(piece)
    const verb = git?.[1]?.toLowerCase()
    const words = tokens(git?.[2] ?? '')
    if (verb === 'reset' && words.includes('--hard')) found.push({ verb, args: [] })
    if (verb === 'checkout') {
      const dashes = words.indexOf('--')
      const paths = dashes === -1 ? words.filter(w => w === '.') : words.slice(dashes + 1)
      if (dashes !== -1 || paths.length > 0 || words.some(w => /^(-f|--force)$/.test(w))) found.push({ verb, args: paths })
    }
    if (verb === 'restore' && (!words.some(w => /^(-S|--staged)$/.test(w)) || words.some(w => /^(-W|--worktree)$/.test(w))))
      found.push({ verb, args: words.filter(w => !w.startsWith('-')) })
    // Every word, not only the dashed ones: -e takes the next word as its pattern.
    if (verb === 'clean' && words.some(w => /^(-\w*f\w*|--force)$/.test(w))) found.push({ verb, args: words })
  }
  return found
}

// The options of git clean that only narrow or describe a run. The preview keeps these and drops every
// other word, so no spelling of force (-ff, -fdf, --forc) or of interactive reaches it.
const CLEAN_FLAGS = new Set(['d', 'x', 'X', 'q', 'n'])
const CLEAN_LONG = new Set(['--quiet', '--dry-run'])

// The dry run that lists what a git clean would remove. -e keeps its pattern: a pattern left behind once
// let the closing -n become it, and `git clean -ffdx -e .env` previewed as a forced delete of .env.
// clean.requireForce is pinned on as well, so an option read wrong makes git refuse rather than delete.
export function cleanPreview(args: readonly string[]): string[] {
  const kept: string[] = []
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    if (arg === '--') break
    if (CLEAN_LONG.has(arg) || /^--exclude=./.test(arg)) kept.push(arg)
    else if (arg === '--exclude' || arg === '-e') {
      const pattern = args[++i]
      if (pattern !== undefined) kept.push('-e', pattern)
    } else if (/^-[A-Za-z]/.test(arg)) {
      let flags = ''
      let pattern: string | undefined
      for (let j = 1; j < arg.length && pattern === undefined; j++) {
        if (arg[j] === 'e') pattern = arg.slice(j + 1) || args[++i]
        else if (CLEAN_FLAGS.has(arg[j]!)) flags += arg[j]
      }
      if (flags !== '') kept.push(`-${flags}`)
      if (pattern !== undefined) kept.push('-e', pattern)
    }
  }
  return ['-c', 'clean.requireForce=true', 'clean', ...kept, '-n']
}

export const isDefaultBranch =(branch: string) => /^(refs\/heads\/)?(main|master)$/.test(branch)

export const isAbsolute = (path: string) => /^([a-z]:)?[\\/]/i.test(path)

// A path under base, with `.` and `..` folded, one slash style and a lower-case drive letter, so two
// spellings of one place compare equal: git prints --git-dir absolute and --git-common-dir relative
// when run from a subdirectory.
export function resolvePath(base: string, path: string): string {
  const parts: string[] = []
  for (const part of (isAbsolute(path) ? path : `${base}/${path}`).replace(/\\/g, '/').split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '.' && (part !== '' || parts.length === 0)) parts.push(part)
  }
  return parts.join('/').replace(/^[a-z]:/i, drive => drive.toLowerCase())
}

// A heredoc with an unquoted delimiter is expanded before it is written: ${x}, $(cmd) and backticks are
// replaced and \\ becomes \, so code written through one loses its template literals and escapes.
const EXPANDED = /\$\{|\$\(|`|\\[\\$`]/

export function expandedHeredoc(command: string): string | undefined {
  const lines = command.split('\n')
  for (const h of heredocs(command)) {
    if (h.quoted) continue
    const body = command.slice(h.bodyStart, h.delimiterLine < lines.length ? h.bodyEnd - lines[h.delimiterLine]!.length : h.bodyEnd)
    const hit = EXPANDED.exec(body)
    if (hit) return hit[0]
  }
  return undefined
}

// The git -C directory, after any other option before the verb; -c is a config value, so the case counts.
const GIT_DASH_C = new RegExp(String.raw`\b[gG]it(?:\.exe)?\s+(?:${GIT_OPTIONS.replace('-[Cc]', '-c')})*-C\s+("[^"]+"|'[^']+'|[^\s;&|]+)`)

const unquote = (s: string) => s.replace(/^["']|["']$/g, '')
const CD = /^\s*(?:cd|Set-Location|sl|pushd)\s+(?:\/d\s+)?("[^"]+"|'[^']+'|[^\s;&|]+)/i

export function commandDir(command: string): string | undefined {
  const cd = CD.exec(command)
  if (cd?.[1]) return unquote(cd[1])
  const dashC = GIT_DASH_C.exec(command)
  return dashC?.[1] ? unquote(dashC[1]) : undefined
}

// A path as Git Bash on Windows spells it (/c/w, ~/w) as the file system does: C:/w, <home>/w.
export const hostPath = (path: string, home: string | undefined, windows: boolean): string => {
  const expanded = home !== undefined ? path.replace(/^~(?=[\\/]|$)/, home) : path
  // A bare drive (C:, d:, /c) is its root.
  return windows ? expanded.replace(/^\/([a-zA-Z])(?=\/|$)/, (_, drive: string) => `${drive.toUpperCase()}:`).replace(/^([A-Za-z]:)$/, '$1/') : expanded
}

const QUOTE = 10
const flat = (s: string) => [...s.replace(/\s+/g, ' ')]

export function quotesUser(script: string, userPrompts: string[]): boolean {
  const chars = flat(script)
  const grams = new Set<string>()
  for (let i = 0; i + QUOTE <= chars.length; i++) grams.add(chars.slice(i, i + QUOTE).join(''))
  return userPrompts.some(p => {
    const words = flat(p)
    for (let i = 0; i + QUOTE <= words.length; i++) {
      const gram = words.slice(i, i + QUOTE).join('')
      if (gram.trim().length === QUOTE && grams.has(gram)) return true
    }
    return false
  })
}

// A Workflow script whose agent() calls name no model runs them all on the session's model.
export const scriptNamesModel = (script: string) => !/\bagent\s*\(/.test(script) || /\bmodel\s*:/.test(script)

const tokens = (piece: string) => [...piece.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3] ?? '')
const words = tokens

// The commands whose switches are written /s /q, joined as /s/q too; for rm, /c is the Git Bash C: drive.
const CMD_STYLE = new Set(['rd', 'rmdir', 'del'])

// The paths a command deletes recursively: rm -r, Remove-Item -Recurse, rmdir /s, rd /s and git worktree
// remove, also behind cmd /c (with its command quoted as one word, or //c from Git Bash). A trailing /*
// names the directory's contents, which for a root, home or the working directory is as good as itself.
export function recursiveDeletes(command: string): string[] {
  return deleteSites(command).map(s => s.target)
}

// A recursive delete and the directory the command has moved to by then: each cd, pushd or Set-Location
// before it in the chain (relative ones stacked), or a git -C of its own. `make && cd .. && rm -rf repo`
// deletes repo beside the session directory, not inside it.
export type DeleteSite = { target: string; dir?: string }

export function deleteSites(command: string): DeleteSite[] {
  const sites: DeleteSite[] = []
  let dir: string | undefined
  for (const piece of pieces(command)) {
    const cd = CD.exec(piece)
    if (cd?.[1]) {
      const to = unquote(cd[1])
      dir = dir === undefined || isAbsolute(to) || /^~/.test(to) ? to : `${dir}/${to}`
      continue
    }
    const dashC = GIT_DASH_C.exec(piece)?.[1]
    for (const target of deletesIn(piece)) sites.push({ target, ...(dashC !== undefined ? { dir: unquote(dashC) } : dir !== undefined ? { dir } : {}) })
  }
  return sites
}

function deletesIn(piece: string): string[] {
  const targets: string[] = []
  {
    let [verb = '', ...args] = words(piece)
    if (/^cmd(\.exe)?$/i.test(verb) && /^\/\/?c$/i.test(args[0] ?? '')) {
      const inner = args.slice(1)
      ;[verb = '', ...args] = inner.length === 1 && /\s/.test(inner[0]!) ? words(inner[0]!) : inner
    }
    const name = verb.toLowerCase().replace(/\.exe$/, '')
    // git takes options before its verb (-C <dir>, -c k=v, --no-pager); the verb comes after them.
    if (name === 'git') while (args[0]?.startsWith('-')) args.splice(0, /^(?:-[Cc]|--git-dir|--work-tree)$/.test(args[0]) ? 2 : 1)
    const cmdStyle = CMD_STYLE.has(name)
    if (cmdStyle) args = args.flatMap(a => (/^\/[a-z](?:\/[a-z])+$/i.test(a) ? a.slice(1).split('/').map(s => `/${s}`) : [a]))
    const plain = args.filter(a => !a.startsWith('-') && !(cmdStyle && /^\/[a-z]$/i.test(a)))
    if (name === 'rm' && args.some(a => /^-\w*r/i.test(a) || a === '--recursive' || /^-Recurse$/i.test(a))) targets.push(...plain)
    else if ((name === 'remove-item' || name === 'ri' || cmdStyle) && args.some(a => /^-Recurse$/i.test(a) || /^\/s$/i.test(a))) {
      const named = args.findIndex(a => /^-(Literal)?Path$/i.test(a))
      targets.push(...(named >= 0 && args[named + 1] ? [args[named + 1] as string] : plain))
    } else if (name === 'git' && args[0] === 'worktree' && args[1] === 'remove') targets.push(...plain.slice(2))
  }
  // The home variables are read as ~, which hostPath expands; any other variable makes a target unknowable.
  return targets
    .map(t => t.replace(/^(?:\$HOME|\$\{HOME\}|%USERPROFILE%|\$env:USERPROFILE|\$\{env:USERPROFILE\}|%HOMEDRIVE%%HOMEPATH%|\$env:HOMEDRIVE\$env:HOMEPATH)(?=[\\/]|$)/i, '~').replace(/^([\\/])\*$/, '$1').replace(/(?<=.)[\\/]\*$/, ''))
    .filter(t => t !== '' && !/[$*?`]/.test(t))
}

// Commands that throw a database or its volumes away: the ORM and framework resets, Docker's volume
// removals, and dropdb. Each is named as written, for the reminder.
const DATA_RESETS: [RegExp, string][] = [
  [/^(?:npx\s+|pnpm\s+(?:exec\s+)?|yarn\s+|bunx\s+)?prisma\s+(?:migrate\s+reset\b|db\s+push\b.*--force-reset)/, 'prisma migrate reset'],
  [/^(?:npx\s+)?supabase\s+db\s+reset\b/, 'supabase db reset'],
  [/^(?:\.\/)?(?:bin\/|bundle\s+exec\s+)?(?:rails|rake)\s+db:(?:drop|reset|purge)\b/, 'rails db:drop'],
  [/^(?:php\s+)?artisan\s+(?:migrate:(?:fresh|refresh)|db:wipe)\b/, 'artisan migrate:fresh'],
  [/^docker(?:-compose|\s+compose)\s+(?:\S+\s+)*down\b.*(?:\s-\w*v|\s--volumes)/, 'docker compose down -v'],
  [/^docker\s+volume\s+(?:rm|prune)\b/, 'docker volume rm'],
  [/^docker\s+system\s+prune\b.*--volumes/, 'docker system prune --volumes'],
  [/^dropdb\b/, 'dropdb'],
]

export const dataResets = (command: string): string[] => [...new Set(pieces(command).flatMap(piece => DATA_RESETS.filter(([re]) => re.test(piece)).map(([, name]) => name)))]

// A recursive delete of one of these has no good reading: the file system's root, a drive, the home
// directory, or the directory the session works in or one above it. Windows paths compare without case.
export function rootLike(path: string, cwd: string, home: string | undefined, windows = false): boolean {
  const norm = (p: string) => {
    const resolved = resolvePath('', p.replace(/^([a-zA-Z]:)$/, '$1/')).replace(/\/+$/, '')
    return windows ? resolved.toLowerCase() : resolved
  }
  const target = norm(path)
  if (target === '' || /^[a-z]:$/.test(target)) return true
  if (home !== undefined && target === norm(home)) return true
  const work = norm(cwd)
  return target === work || work.startsWith(`${target}/`)
}

// Hangul, kana, CJK ideographs and their punctuation: scripts a model should write as themselves.
const CJK_RANGES: [number, number][] = [
  [0x1100, 0x11ff],
  [0x3000, 0x30ff],
  [0x3130, 0x318f],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xff00, 0xffef],
]
const CJK = (code: number) => CJK_RANGES.some(([from, to]) => code >= from && code <= to)

const ESCAPE = /\\u([0-9a-fA-F]{4})/g
const hex = (code: number) => code.toString(16).padStart(4, '0')
const LITERAL_CJK = new RegExp(`[${CJK_RANGES.map(([from, to]) => `\\u${hex(from)}-\\u${hex(to)}`).join('')}]`)

function cjkEscape(text: string): string | undefined {
  for (const m of text.matchAll(ESCAPE)) if (CJK(parseInt(m[1] ?? '', 16))) return m[0]
  return undefined
}

export const isProse = (path: string) => /\.(md|mdx|markdown|txt|rst|adoc|org)$/i.test(path)

// Text a tool call writes where a CJK escape is a mistake rather than code: anything in a prompt-like
// parameter, and in files only for prose files or when the same text also holds literal CJK.
const texts = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v !== null && typeof v === 'object' ? Object.values(v).flatMap(texts) : [])

export function writtenFile(tool: string, input: Record<string, unknown>): { path: string; texts: string[] } | undefined {
  if (tool !== 'Write' && tool !== 'Edit' && tool !== 'MultiEdit' && tool !== 'NotebookEdit') return undefined
  return {
    path: String(input.file_path ?? input.notebook_path ?? ''),
    texts: [input.content, input.new_string, input.new_source, ...(Array.isArray(input.edits) ? input.edits.map(e => (e as { new_string?: unknown }).new_string) : [])].flatMap(texts),
  }
}

export function misEscapedCjk(tool: string, input: Record<string, unknown>): string | undefined {
  const file = writtenFile(tool, input)
  if (file !== undefined) return file.texts.map(t => (isProse(file.path) || LITERAL_CJK.test(t) ? cjkEscape(t) : undefined)).find(Boolean)
  if (tool === 'AskUserQuestion' || tool === 'TodoWrite' || tool === 'TaskCreate' || tool === 'TaskUpdate' || tool === 'Agent') return texts(input).map(cjkEscape).find(Boolean)
  return undefined
}

// One line of the command, for the stash message, cut between code points.
export const commandHead = (command: string): string => {
  const line = [...(command.split('\n').find(l => l.trim() !== '') ?? '').replace(/\r$/, '')]
  return line.length > 60 ? `${line.slice(0, 59).join('')}…` : line.join('')
}
