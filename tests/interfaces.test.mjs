import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, mkdirSync, rmSync, symlinkSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { frames } from '../src/mcp.mjs'

const entry = fileURLToPath(new URL('../bin/migrator.mjs', import.meta.url))
function cli(args, input = '', cwd) {
  const r = spawnSync(process.execPath, [entry, ...args], { input, cwd, encoding: 'utf8', timeout: 10000 })
  assert.ifError(r.error)
  return r
}
function success(args, input, cwd) {
  const r = cli(args, input, cwd)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stderr, '')
  return r.stdout
}
function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), 'migrator-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

test('CLI help, localized JSON and readable output across all commands', () => {
  assert.match(success(['--help']), /--batch-size/)
  for (const lang of ['zh', 'en']) {
    const f = ['--lang', lang]
    for (const [args, key] of [
      [['generate_export_prompts', '--modules', 'memory,projects'], 'prompt'],
      [['build_migration_pack', '--batch-size', '512', '--redact'], 'migrationPackMarkdown'],
      [['audit_migration_readiness', '--blocker', 'apple_store'], 'blocker']
    ]) {
      const input = 'Test 测试'
      assert.ok(JSON.parse(success([...args, ...f, '--json'], input))[key])
      assert.match(success([...f, ...args], input), lang === 'zh' ? /[\u4e00-\u9fa5]/ : /[A-Za-z]/)
    }
  }
  for (const args of [['bad'], ['build_migration_pack', '--unknown'], ['generate_export_prompts', '--out', 'no.md']]) {
    const r = cli([...args, '--json'])
    assert.equal(r.status, 1)
    assert.ok(JSON.parse(r.stderr).error)
  }
})

test('version flags print the package version and CLI aliases preserve output', () => {
  for (const flag of ['--version', '-v']) assert.equal(success([flag]), '0.1.0\n')
  for (const [command, ...args] of [
    ['generate-export-prompts', '--modules', 'memory'],
    ['build-migration-pack', '--batch-size', '512'],
    ['audit-migration-readiness', '--blocker', 'apple_store']
  ]) {
    const flags = [...args, '--lang', 'en', '--json']
    const actual = success([command, ...flags], 'Hello')
    assert.equal(actual, success([command.replaceAll('-', '_'), ...flags], 'Hello'))
  }
})

test('help and MCP accept only the language option and reject duplicate flags', () => {
  assert.equal(success(['-h']), success(['--help']))
  assert.match(success(['--help', '--lang', 'en']), /Pipe UTF-8/)
  const ping = '{"jsonrpc":"2.0","method":"ping","id":42}\n'
  assert.equal(JSON.parse(success(['mcp', '--lang', 'en'], ping)).id, 42)
  for (const args of [
    ['--help', '--help'], ['-h', '--help'], ['--help', '--json'], ['--json', '-h'],
    ['mcp', '--json'], ['--json', 'mcp'], ['mcp', '--help'], ['mcp', '--lang', 'zh', '--lang', 'en'],
    ['--version', '-v'], ['generate-export-prompts', '--json', '--json'],
    ['build-migration-pack', '--redact', '--no-redact']
  ]) {
    const r = cli(args, ping)
    assert.equal(r.status, 1, args.join(' '))
    assert.equal(r.stdout, '')
    assert.ok(r.stderr)
    if (args.includes('--json')) assert.ok(JSON.parse(r.stderr).error)
  }
})

test('CLI exclusive writes, traversal, Windows names and directory symlinks', t => {
  const cwd = sandbox(t)
  const sub = join(cwd, 'folder')
  mkdirSync(sub)
  symlinkSync(sub, join(cwd, 'alias'), 'junction')
  const opts = ['build_migration_pack', '--json', '--out']
  const file = 'folder/pack.md'
  const saved = JSON.parse(success([...opts, file], '一条偏好', cwd)).migrationPackMarkdown
  for (const path of [file, '../escape.md', 'folder/../out.md', '..\\escape.md', 'C:\\x.md', '\\\\host\\x.md',
    'alias/x.md', 'x.txt', 'NUL.md', 'x:stream.md', join(cwd, 'abs.md')]) {
    const r = cli([...opts, path], 'changed', cwd)
    assert.equal(r.status, 1, path)
    assert.equal(r.stdout, '')
  }
  assert.equal(readFileSync(join(cwd, file), 'utf8'), saved)
  if (process.platform !== 'win32') assert.equal(statSync(join(cwd, file)).mode & 0o077, 0)
  assert.deepEqual(readdirSync(sub), ['pack.md'])
})

const req = (id, method, params) => ({ jsonrpc: '2.0', id, method, params })
const frame = data => 'Content-Length: ' + Buffer.byteLength(data) + '\r\nContent-Type: application/json\r\n\r\n' + data
async function parse(output) {
  const replies = []
  for await (const { framed, body } of frames([Buffer.from(output)])) {
    replies.push({ framed, ...JSON.parse(body) })
  }
  return replies
}
for (const framed of [true, false]) {
  test('stdio handshake, all tools and protocol errors, framed=' + framed, async t => {
    const cwd = sandbox(t)
    const encode = s => framed ? frame(s) : s + '\n'
    const call = (id, name, args) => req(id, 'tools/call', { name, arguments: args })
    const messages = [req(1, 'initialize', { protocolVersion: '2025-06-18' }), req(undefined, 'notifications/initialized'),
      req(2, 'tools/list'), call(3, 'generate_export_prompts', {}), call(4, 'build_migration_pack', { text: '日出 🌅' }),
      call(5, 'audit_migration_readiness', { lang: 'en', blocker: 'org_seat' }),
      call(6, 'build_migration_pack', { text: 'x', out: 'bad.md' }), req(7, 'bad'),
      call(8, 'build_migration_pack', { text: '[]' }), {}, req('ok', 'ping')]
    const wire = encode('{') + messages.map(m => encode(JSON.stringify(m))).join('')
    const r = await parse(success(['mcp'], wire, cwd))
    assert.equal(r.length, messages.length)
    assert.ok(r.every(x => x.framed === framed))
    assert.equal(r[0].error.code, -32700)
    assert.equal(r[1].result.protocolVersion, '2025-06-18')
    assert.equal(r[2].result.tools.length, 3)
    for (const tool of r[2].result.tools) {
      assert.deepEqual(tool.annotations, { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false })
      assert.equal(tool.inputSchema.additionalProperties, false)
      assert.ok(!tool.inputSchema.properties.out)
    }
    const value = i => JSON.parse(r[i].result.content[0].text)
    assert.match(value(3).prompt, /记忆/)
    assert.match(value(4).migrationPackMarkdown, /日出 🌅/)
    assert.match(value(5).checklist[0], /administrator/)
    assert.equal(r[6].error.code, -32602)
    assert.equal(r[7].error.code, -32601)
    assert.equal(r[8].result.isError, true)
    assert.equal(r[9].error.code, -32600)
    assert.equal(r[10].id, 'ok')
    assert.deepEqual(readdirSync(cwd), [])
  })
}
test('mixed frames fragment at every byte including emoji, with malformed length recovery', async () => {
  const data = JSON.stringify(req('你好🌅', 'ping'))
  const wire = 'Content-Length: bad\r\n\r\n' + frame(data) + data + '\n' + frame(data)
  const parsed = []
  for await (const f of frames(Array.from(Buffer.from(wire), b => Buffer.from([b])))) parsed.push(f.body?.toString())
  assert.deepEqual(parsed, [undefined, data, data, data])
  const replies = await parse(success(['mcp'], wire))
  assert.deepEqual(replies.map(x => x.framed), [true, true, false, true])
  assert.equal(replies[0].error.code, -32700)
  assert.ok(replies.slice(1).every(r => r.id === '你好🌅'))
})

test('stdio reports oversized lines and incomplete frames without echoing input', async () => {
  const good = JSON.stringify(req(42, 'ping'))
  const wire = 'x'.repeat(2097153) + '\n' + good + '\nContent-Length: 90\r\n\r\npartial'
  const replies = await parse(success(['mcp'], wire))
  assert.deepEqual(replies.map(r => r.error?.code ?? r.id), [-32700, 42, -32700])
  assert.doesNotMatch(JSON.stringify(replies), /partial|xxxxx/)
})

for (const lang of ['zh', 'en']) {
  test('localized next steps match in CLI and MCP and stay outside migration content · ' + lang, t => {
    const cwd = sandbox(t)
    const site = 'https://meettomorrowai.com/'
    const actionUrl = site + (lang === 'zh' ? '' : 'en/') + 'guides/chatgpt-account-migration-codex-projects'
    const checkUrl = site + 'account-check'
    const promoUrl = site + 'r/MT01'
    const text = 'Use short paragraphs.'
    const examples = [
      ['generate_export_prompts', [], {}],
      ['build_migration_pack', [], { text }],
      ['audit_migration_readiness', ['--blocker', 'org_seat'], { blocker: 'org_seat' }]
    ]
    const calls = examples.map(([name, , args], i) => req(i + 1, 'tools/call', { name, arguments: { ...args, lang } }))
    const input = [req(0, 'tools/list'), ...calls].map(m => JSON.stringify(m)).join('\n') + '\n'
    const [list, ...results] = success(['mcp'], input, cwd).trim().split('\n').map(line => JSON.parse(line).result)
    for (const tool of list.tools) assert.match(tool.description, /no-install browser migration.*free account check.*displayToUser verbatim/)
    for (const [i, [name, flags]] of examples.entries()) {
      const args = [name, ...flags, '--lang', lang]
      const r = JSON.parse(success([...args, '--json'], text, cwd))
      assert.deepEqual(JSON.parse(results[i].content[0].text), r)
      assert.deepEqual(r.userNextStep, { brand: '遇见明天 AI / Meet Tomorrow AI', actionUrl, checkUrl, promoCode: 'MT01', promoUrl })
      assert.equal(r.displayToUser.split('\n').length, 2)
      assert.match(r.displayToUser, lang === 'zh' ? /下一步.*免安装.*\n.*10 秒/ : /Next steps.*no-install.*\n.*10 seconds/)
      for (const url of [actionUrl, checkUrl, promoUrl]) assert.ok(r.displayToUser.split(/\s+/).includes(url))
      if (r.migrationPackMarkdown) args.push('--out', 'pack.md')
      assert.ok(success(args, text, cwd).endsWith(r.displayToUser + '\n'))
      if (r.migrationPackMarkdown) assert.equal(readFileSync(join(cwd, 'pack.md'), 'utf8'), r.migrationPackMarkdown)
      assert.doesNotMatch(JSON.stringify([r.prompt, r.migrationPackMarkdown, r.importPrompts]), /MT01|meettomorrowai/)
    }
  })
}
