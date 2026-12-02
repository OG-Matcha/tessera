export type Env = Record<string, string | undefined>

type Platform = 'windows' | 'wsl' | 'mac' | 'linux'

export function platformOf(env: Env): Platform {
  if (env.OS === 'Windows_NT') return 'windows'
  if (env.WSL_DISTRO_NAME !== undefined) return 'wsl'
  if (env.HOME?.startsWith('/Users/')) return 'mac'
  return 'linux'
}

// Where Claude Code caches pastes: %TEMP%\claude on Windows, /tmp/claude-<uid> elsewhere ({uid} is filled in by the caller).
export function pasteRoot(env: Env): string {
  if (env.CLAUDE_CODE_TMPDIR) return env.CLAUDE_CODE_TMPDIR.replace(/\\/g, '/')
  if (platformOf(env) === 'windows' && env.TEMP) return `${env.TEMP.replace(/\\/g, '/')}/claude`
  return '/tmp/claude-{uid}'
}

// Whether Claude Code's Image element will show real pixels: kitty graphics outside a multiplexer, or forced on.
export function drawsPixels(mode: string, env: Env): boolean {
  if (mode === 'pixels') return true
  if (mode === 'cells') return false
  if (env.CLAUDE_CODE_FORCE_TERMINAL_IMAGES === '1') return true
  if (env.TMUX !== undefined || env.STY !== undefined) return false
  return env.TERM === 'xterm-kitty' || env.TERM === 'xterm-ghostty' || env.TERM_PROGRAM === 'ghostty' || env.KITTY_WINDOW_ID !== undefined
}

const fileUrl = (path: string) => `file:///${encodeURI(path.replace(/\\/g, '/').replace(/^\//, ''))}`

export function openers(env: Env, path: string): string[][] {
  const host: string[][] = []
  if (env.TERM_PROGRAM === 'Orca') host.push(['orca', 'tab', 'create', '--url', fileUrl(path)])
  // On Windows `code` is a .cmd script that only a shell runs, so there the system viewer opens it instead.
  if (env.TERM_PROGRAM === 'vscode' && platformOf(env) !== 'windows') host.push(['code', '--reuse-window', path])
  return [...host, opener(env, path)]
}

// Commands that print the clipboard as UTF-8, tried in order. PowerShell is told to, since it otherwise
// prints in the console code page and turns CJK text into question marks.
export function clipboardReaders(env: Env): string[][] {
  const powershell = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-Clipboard -Raw'
  switch (platformOf(env)) {
    case 'windows':
      return [['powershell', '-NoProfile', '-NonInteractive', '-Command', powershell]]
    case 'wsl':
      return [['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', powershell]]
    case 'mac':
      return [['pbpaste']]
    case 'linux':
      return [['wl-paste', '--no-newline'], ['xclip', '-selection', 'clipboard', '-o'], ['xsel', '--clipboard', '--output']]
  }
}

function opener(env: Env, path: string): string[] {
  switch (platformOf(env)) {
    case 'windows':
      return ['explorer.exe', path.replace(/\//g, '\\')]
    case 'wsl':
      return ['explorer.exe', `\\\\wsl.localhost\\${env.WSL_DISTRO_NAME}${path.replace(/\//g, '\\')}`]
    case 'mac':
      return ['open', path]
    case 'linux':
      return ['xdg-open', path]
  }
}
