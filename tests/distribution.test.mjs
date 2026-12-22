import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = file => readFileSync(join(root, file), 'utf8')
const pkg = JSON.parse(read('package.json'))
const metadata = JSON.parse(read('server.json'))

function* files(dir = '') {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(entry.name)) continue
    const name = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(name)
    else if (entry.isFile()) yield name
  }
}

test('package, local stdio metadata and tool installation files agree', () => {
  assert.equal(pkg.version, '0.1.0')
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.bin[pkg.name], './bin/migrator.mjs')
  assert.equal(metadata.name, pkg.mcpName)
  assert.equal(pkg.mcpName, 'io.github.alicehore91-glitch/chatgpt-account-migrator')
  assert.equal(metadata.version, pkg.version)
  assert.equal(metadata.packages[0].identifier, pkg.name)
  assert.equal(metadata.packages[0].version, pkg.version)
  assert.equal(metadata.packages[0].transport.type, 'stdio')
  assert.ok(metadata.$schema.endsWith('/2025-12-11/server.schema.json'))
  assert.ok(!metadata.remotes)
  assert.ok(!pkg.dependencies && !pkg.optionalDependencies && !pkg.devDependencies)
  for (const name of ['遇见明天 AI', 'Meet Tomorrow AI']) assert.ok(pkg.keywords.includes(name))
})

test('source and documentation have no disallowed terms, static pricing, local workspace paths or unapproved URLs', () => {
  const terms = /虚拟\s*卡|virtual[\s_-]+card|免税\s*州|飞\s*书|zo[v]o|黑\s*卡|自动关\s*续费/i
  const prices = /[$¥￥€£]\s*\d|\d+(?:\.\d+)?\s*(?:元|美元|人民币|USD|CNY|RMB)\b/i
  const privatePaths = /\/(?:Users|home|private\/tmp)\/|[a-z]:\\Users\\|github\.com[/:]|git[@]|actions[-_]probe/i
  for (const file of files()) {
    const s = read(file)
    for (const pattern of [terms, prices, privatePaths]) assert.doesNotMatch(s, pattern, file)
    for (const [url] of s.matchAll(/https?:\/\/[^\s)'"<>]+/g)) {
      assert.ok(/^https:\/\/(?:meettomorrowai\.com\/|static\.modelcontextprotocol\.io\/schemas\/)/.test(url), file)
    }
    if (/^(?:src|bin)[/\\]/.test(file)) {
      assert.doesNotMatch(s, /\bisTTY\b|node:tty/)
      assert.doesNotMatch(s, /node:(?:http|https|net|dgram|dns|tls|child_process)|fetch\s*\(|WebSocket|clipboard/i)
      if (file.startsWith('src')) assert.doesNotMatch(s, /node:fs|writeFile/)
    }
  }
})

test('offline npm pack dry run contains only the runtime, skill, notices and metadata', () => {
  const args = ['pack', '--offline', '--dry-run', '--ignore-scripts', '--json']
  const npm = process.env.npm_execpath
  const r = spawnSync(npm ? process.execPath : 'npm', npm ? [npm, ...args] : args,
    { cwd: root, encoding: 'utf8', timeout: 20000, shell: !npm && process.platform === 'win32' })
  assert.ifError(r.error)
  assert.equal(r.status, 0, r.stderr)
  const [result] = JSON.parse(r.stdout)
  assert.deepEqual(result.files.map(f => f.path).sort(), [
    'LICENSE', 'README.md', 'README.zh-CN.md', 'SECURITY.md', 'package.json', 'server.json', 'glama.json', 'smithery.yaml',
    'bin/migrator.mjs', 'src/mcp.mjs', 'src/pack.mjs', 'src/prompts.mjs', 'src/tools.mjs',
    'skills/chatgpt-account-migrator/SKILL.md', 'skills/chatgpt-account-migrator/agents/openai.yaml'
  ].sort())
})
