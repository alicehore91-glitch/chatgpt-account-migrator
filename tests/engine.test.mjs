import test from 'node:test'
import assert from 'node:assert/strict'
import { run } from '../src/tools.mjs'
import { blockers, modules } from '../src/prompts.mjs'

const pemMarker = edge => ['-----' + edge, 'PRIVATE KEY-----'].join(' ')
const pack = (text, opts) => run('build_migration_pack', { text, ...opts })
for (const lang of ['zh', 'en']) {
  test(lang + ' removes CSI, OSC and raw controls from plain notes and decoded JSON', () => {
    const plain = pack('Hello', { lang })
    for (const text of [
      '\x1b[31mHello\x1b[0m',
      '\x1b[?25l\x1b[38;5;42mHello\x1b[0m\x1b[?25h',
      '\x1b]0;window title\x07Hello',
      '\x1b]8;;link target\x1b\\Hello\x1b]8;;\x1b\\',
      '\x9d0;window title\x9c\x9b31mHe\x00llo\x9b0m'
    ]) {
      const result = pack(text, { lang })
      assert.equal(result.migrationPackMarkdown, plain.migrationPackMarkdown)
      assert.deepEqual(result.importPrompts, plain.importPrompts)
      const nested = JSON.stringify({ ['\x1b[1mmemory\x1b[0m']: [text] })
      assert.deepEqual(pack(nested, { lang }), pack('{"memory":["Hello"]}', { lang }))
    }
  })

  test(lang + ' exports only requested modules with review and safety guidance', () => {
    for (const key of modules) {
      const { prompt, review } = run('generate_export_prompts', { lang, modules: [key] })
      assert.match(prompt, new RegExp('- ' + key + ' —'))
      assert.equal(prompt.split(' — ').length, 2)
      assert.match(prompt, /JSON/)
      assert.match(prompt, lang === 'zh' ? /银行卡/ : /bank card/)
      assert.match(review, lang === 'zh' ? /设置/ : /Settings/)
    }
    assert.equal(run('generate_export_prompts', { lang }).modules.length, 5)
  })
  test(lang + ' seven tailored audits, verified route set', () => {
    const steps = new Set()
    assert.equal(blockers.length, 7)
    for (const blocker of blockers) {
      const { checklist, links } = run('audit_migration_readiness', { lang, blocker })
      steps.add(checklist[0])
      assert.match(checklist.join(' '), /Export data/)
      assert.match(checklist.join(' '), lang === 'zh' ? /遇见明天 AI/ : /Meet Tomorrow AI/)
      const index = 'https://meettomorrowai.com/' + (lang === 'zh' ? '' : 'en/') + 'guides'
      assert.deepEqual(Object.values(links), [index, index + '/chatgpt-keep-history-projects-upgrade',
        index + '/chatgpt-apple-google-store-to-web', 'https://meettomorrowai.com/account-check'])
    }
    assert.equal(steps.size, 7)
  })
  test(lang + ' classifies, deduplicates and preserves scope in Markdown and JSON', () => {
    const r = pack('Teacher\n- Teacher \n- Use concise prose\n## Project Orion\n- beta\n## Project B\n- beta\n- gamma\n# Workflow\n1. review', { lang })
    assert.deepEqual(r.stats, { estimatedEntries: 6, duplicatesRemoved: 1, needsBatching: false, batchCount: 1 })
    assert.equal(r.checklist.length, 4)
    assert.equal(r.migrationPackMarkdown.match(/^## /gm).length, 6)
    assert.match(r.importPrompts[0], /Project Orion — beta/)
    const nested = JSON.stringify({ memory: ['A','A'], projects: { A: ['plan'], B: ['plan'] }, count: 0, active: false })
    const j = pack('\x60\x60\x60json\n' + nested + '\n\x60\x60\x60', { lang })
    assert.equal(j.stats.estimatedEntries, 5)
    assert.match(j.importPrompts[0], /projects \/ B — plan/)
    assert.match(j.migrationPackMarkdown, /active — false/)
  })
  test(lang + ' batches long Unicode entries within the complete prompt budget', () => {
    const long = '🌅中'.repeat(8000)
    const { importPrompts, stats } = pack(long, { batchSize: 512, lang })
    assert.ok(stats.needsBatching)
    assert.equal(importPrompts.length, stats.batchCount)
    assert.ok(importPrompts.every(p => p.length <= 512 && Buffer.from(p).toString() === p))
    assert.equal(importPrompts.map(p => p.split('\n\n').at(-1)).join('').split('] ').at(-1), long)
  })
}

test('sensitive examples are synthesized, removed across every output, and reported without excerpts', () => {
  const sample = 'example' + 'Only1234'
  const text = ['# sk-' + sample, 'api_key=' + sample, '密码：' + sample, 'Token: ' + sample,
    'Authorization: Bearer ' + sample, 'Password = "' + sample + ' with spaces"', 'Bearer ' + sample,
    '1'.repeat(16), pemMarker('BEGIN'), sample, pemMarker('END')].join('\n')
  const r = pack(text)
  assert.ok(r.findings.apiKey && r.findings.token && r.findings.credential && r.findings.card && r.findings.privateKey)
  assert.ok(!JSON.stringify(r).includes(sample))
  assert.match(r.migrationPackMarkdown, /REDACTED/)
  const nested = JSON.stringify({ memory: [{ apiKey: sample, access_token: { value: sample }, password: sample }] })
  assert.ok(!JSON.stringify(pack(nested)).includes(sample))
  const raw = pack(nested, { redact: false, lang: 'en' })
  assert.ok(raw.importPrompts[0].includes(sample))
  assert.match(raw.warnings[0], /unmasked/)
})
test('invalid options, unsupported writes, empty and oversized input fail closed', () => {
  for (const args of [{ text: 'a', out: 'x.md' }, { text: '[]' }, { text: ' ' }, { text: 'a'.repeat(262145) },
    { text: 'x', batchSize: 511 }, { text: 'x', redact: 0 }, { text: 'a\n'.repeat(5001) }]) {
    assert.throws(() => run('build_migration_pack', args))
  }
  for (const args of [{ lang: 'fr' }, { modules: [] }, { modules: ['bad'] }, { modules: ['memory', 'memory'] }]) {
    assert.throws(() => run('generate_export_prompts', args))
  }
  assert.throws(() => run('audit_migration_readiness', { blocker: 'toString' }))
})

test('multiline key blocks stay masked even after a field label, and terminal controls are removed', () => {
  const value = 'synthetic' + 'Only'
  const body = ['secret: ' + pemMarker('BEGIN'), value, pemMarker('END'), '\x1b[31mend'].join('\r\n')
  for (const text of [body, JSON.stringify({ memory: [body] })]) {
    const result = pack(text)
    assert.equal(result.findings.privateKey, 1)
    assert.ok(!JSON.stringify(result).includes(value))
    assert.doesNotMatch(result.migrationPackMarkdown, /\x1b/)
    assert.match(result.migrationPackMarkdown, /end/)
  }
})

for (const lang of ['zh','en']) {
  test(lang + ' backup, owner limits and manual Codex switch stay outside import prompts', () => {
    const result = pack('Keep paragraphs short.', {lang})
    const audit = run('audit_migration_readiness', {lang, blocker:'annual_plan'})
    for (const output of [result.migrationPackMarkdown, audit.checklist.join('\n')]) {
      for (const item of ['Export data', 'Edit', 'Free 5/5', 'Go/Plus 25/10', 'Pro 40/100', 'codex logout\ncodex login'])
        assert.ok(output.includes(item))
      assert.match(output, lang === 'zh' ? /7 天.*24 小时.*侧栏/ : /7 days.*24 hours.*sidebar/)
      assert.match(output, lang === 'zh' ? /不转移所有权.*勿注销旧号/ : /does not transfer ownership.*old account/)
    }
    assert.doesNotMatch(result.importPrompts.join(' '), /codex logout|Export data/)
  })
}
