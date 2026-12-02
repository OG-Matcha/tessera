// Builds hooks/vendor/prism.js and hooks/vendor/mermaid-text.js from their npm sources, unminified, so
// the shipped code reads as its source does. Run from scripts/ after `npm ci`: node build-vendor.mjs
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const vendor = fileURLToPath(new URL('../hooks/vendor/', import.meta.url))

// Prism's language files extend the global Prism, so core is made global before they load. The mod
// reads two things: the grammars and the tokenizer.
const PRISM_LANGUAGES = ['clike', 'markup', 'css', 'javascript', 'typescript', 'jsx', 'tsx', 'python', 'go', 'rust', 'java', 'kotlin', 'swift', 'c', 'cpp', 'csharp', 'ruby', 'json', 'yaml', 'toml', 'sql', 'diff', 'docker', 'hcl']
const prismEntry = [
  "const Prism = require('prismjs/components/prism-core.js')",
  'globalThis.Prism = Prism',
  ...PRISM_LANGUAGES.map(l => `require('prismjs/components/prism-${l}.js')`),
  'export const languages = Prism.languages',
  'export const tokenize = (code, grammar) => Prism.tokenize(code, grammar)',
].join('\n')

// beautiful-mermaid's ASCII renderer only (no SVG, no layout engine). Its chart size is a constant;
// tessera sizes charts to the terminal, so the build makes it settable through setChartSize.
// The package exports only its built bundle, so its source files are named by path.
const modules = (process.env.VENDOR_NODE_PATH ?? `${here}node_modules`).replace(/\\/g, '/')
const mermaidEntry = [
  `export { renderMermaidAscii } from '${modules}/beautiful-mermaid/src/ascii/index.ts'`,
  `export { setChartSize } from '${modules}/beautiful-mermaid/src/ascii/xychart.ts'`,
].join('\n')
const chartSize = {
  name: 'chart-size',
  setup(b) {
    b.onLoad({ filter: /beautiful-mermaid[\\/]src[\\/]ascii[\\/]xychart\.ts$/ }, async args => {
      const source = await readFile(args.path, 'utf8')
      const settable = source.replace('const PLOT_WIDTH =', 'let PLOT_WIDTH =').replace('const PLOT_HEIGHT =', 'let PLOT_HEIGHT =')
      if (settable === source) throw new Error('xychart.ts no longer declares PLOT_WIDTH and PLOT_HEIGHT')
      return { contents: `${settable}\nexport const setChartSize = (width: number, height: number) => {\n  PLOT_WIDTH = width\n  PLOT_HEIGHT = height\n}\n`, loader: 'ts' }
    })
    // An edge label with spaces (push = build) is drawn over its line, and the line showed through the
    // gaps (push =│build). After the labels are merged, each gap inside a label's text is cleared.
    b.onLoad({ filter: /beautiful-mermaid[\\/]src[\\/]ascii[\\/]draw\.ts$/ }, async args => {
      const source = await readFile(args.path, 'utf8')
      const merged = "  graph.canvas = mergeCanvases(graph.canvas, zero, useAscii, ...labelCanvases)\n"
      if (!source.includes(merged)) throw new Error('draw.ts no longer merges labelCanvases as expected')
      const clearGaps = [
        'function clearLabelGaps(canvas: Canvas, label: Canvas): void {',
        '  for (let y = 0; y < (label[0]?.length ?? 0); y++) {',
        "    const xs = label.map((col, x) => (col[y] !== ' ' ? x : -1)).filter(x => x >= 0)",
        '    if (xs.length === 0) continue',
        '    for (let x = xs[0]!; x <= xs[xs.length - 1]!; x++) {',
        "      if (label[x]![y] === ' ' && !/^[a-zA-Z0-9]$/.test(canvas[x]![y]!)) canvas[x]![y] = ' '",
        '    }',
        '  }',
        '}',
      ].join('\n')
      return { contents: `${source.replace(merged, `${merged}  for (const label of labelCanvases) clearLabelGaps(graph.canvas, label)\n`)}\n${clearGaps}\n`, loader: 'ts' }
    })
  },
}

const common = { bundle: true, format: 'esm', target: 'es2023', platform: 'neutral', minify: false, legalComments: 'inline', nodePaths: [modules], logLevel: 'warning' }
await build({ ...common, stdin: { contents: prismEntry, resolveDir: here, sourcefile: 'prism-entry.js' }, outfile: `${vendor}prism.js`, banner: { js: '// Built by scripts/build-vendor.mjs from prismjs 1.30.0 (MIT). Unminified.' } })
await build({ ...common, stdin: { contents: mermaidEntry, resolveDir: here, sourcefile: 'mermaid-entry.js' }, outfile: `${vendor}mermaid-text.js`, plugins: [chartSize], banner: { js: '// Built by scripts/build-vendor.mjs from beautiful-mermaid 1.1.3 (MIT), its ASCII renderer only. Unminified.' } })
