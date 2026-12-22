#!/usr/bin/env node
import { lstatSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { run, tools } from '../src/tools.mjs'
import { blockers, modules } from '../src/prompts.mjs'
import { serve } from '../src/mcp.mjs'

const argv = process.argv.slice(2)
const aliases = new Map(tools.map(({ name }) => [name.replaceAll('_', '-'), name]))
const english = argv.includes('en')
const usage = [
  'ChatGPT Account Migrator · 遇见明天 AI（Meet Tomorrow AI）',
  'chatgpt-account-migrator --version | -v',
  'chatgpt-account-migrator --help | -h [--lang zh|en]',
  'chatgpt-account-migrator mcp [--lang zh|en]',
  'chatgpt-account-migrator <tool> [--lang zh|en] [--json]',
  '  generate_export_prompts | generate-export-prompts [--modules ' + modules.join(',') + ']',
  '  build_migration_pack | build-migration-pack [--redact|--no-redact] [--batch-size 3000] [--out pack.md]',
  '  audit_migration_readiness | audit-migration-readiness --blocker ' + blockers.join('|'),
  english ? 'Pipe UTF-8 text, Markdown or JSON into build_migration_pack. Masking is on by default. Use a new relative .md path.' :
    '通过标准输入传入 UTF-8 纯文本、Markdown 或 JSON。默认脱敏。输出文件须为新建的相对路径 .md 文件。'
].join('\n')

function writePack(file, markdown) {
  const parts = file.replace(/^\.([\\/])/, '').split(/[\\/]/)
  if (!/\.md$/i.test(file) || path.win32.isAbsolute(file) || parts.some(p =>
    !p || /[<>:"|?*\x00-\x1f]|[. ]$/.test(p) || /^(con|nul|prn|aux|com\d|lpt\d)(\.|$)/i.test(p))) throw new TypeError()
  let parent = process.cwd()
  for (const part of parts.slice(0, -1)) {
    parent = path.join(parent, part)
    if (!lstatSync(parent).isDirectory()) throw new TypeError()
  }
  writeFileSync(path.join(parent, parts.at(-1)), markdown, { flag: 'wx', mode: 0o600 })
}

async function readText() {
  const chunks = []
  let size = 0
  for await (const chunk of process.stdin) {
    size += chunk.length
    if (size > 262144) throw new RangeError()
    chunks.push(chunk)
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
}

function render(result) {
  if (result.migrationPackMarkdown) return result.migrationPackMarkdown
  if (result.prompt) return [result.safety, result.prompt, result.review].join('\n\n')
  const { guides, keepExistingAccount, switchBilling, accountCheck } = result.links
  const titles = english ? ['Guides', 'Keep an existing account', 'Switch billing', 'Optional account check'] :
    ['指南', '保留原号与项目', '切换订阅渠道', '可选账号体检']
  return [...result.checklist.map(s => '- [ ] ' + s), '',
    ...[guides, keepExistingAccount, switchBilling, accountCheck].map((url, i) => titles[i] + ' · ' + url)].join('\n')
}

async function main() {
  if (!argv.length) return console.log(usage)
  if (argv.length === 1 && ['--version', '-v'].includes(argv[0])) {
    return console.log(createRequire(import.meta.url)('../package.json').version)
  }
  const args = {}
  let command, out, json = false
  const seen = new Set()
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i]
    if (!key.startsWith('-') && !command) { command = aliases.get(key) ?? key; continue }
    const option = key === '--no-redact' ? '--redact' : key === '-h' ? '--help' : key
    if (seen.has(option)) throw new TypeError()
    seen.add(option)
    if (option === '--help') continue
    if (key === '--json') { json = true; continue }
    if (option === '--redact') { args.redact = key === '--redact'; continue }
    const value = argv[++i]
    if (!value || value.startsWith('-')) throw new TypeError()
    switch (key) {
      case '--lang': args.lang = value; break
      case '--out': out = value; break
      case '--modules': args.modules = value.split(',').map(s => s.trim()); break
      case '--blocker': args.blocker = value; break
      case '--batch-size': args.batchSize = Number(value); break
      default: throw new TypeError()
    }
  }
  const help = seen.has('--help')
  if (help || command === 'mcp') {
    if ((help && command) || json || out || Object.keys(args).some(k => k !== 'lang') ||
        !['zh', 'en'].includes(args.lang ?? 'zh')) throw new TypeError()
    if (help) return console.log(usage)
    return serve(args.lang ?? 'zh')
  }
  if (out && command !== 'build_migration_pack') throw new TypeError()
  if (command === 'build_migration_pack') args.text = await readText()
  const result = run(command, args)
  if (out) writePack(out, result.migrationPackMarkdown)
  console.log(json ? JSON.stringify(result) : render(result))
}

process.stdout.on('error', err => process.exit(err.code === 'EPIPE' ? 0 : 1))
main().catch(() => {
  const error = english ? 'Check options, input size and output path. See --help.' : '请检查参数、输入大小和输出路径，详见 --help。'
  console.error(argv.includes('--json') ? JSON.stringify({ error }) : error)
  process.exitCode = 1
})
