import { once } from 'node:events'
import { tools, run, object } from './tools.mjs'

const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const error = (code, message, id = null) => ({ jsonrpc: '2.0', id, error: { code, message } })

function respond(body, lang) {
  let req
  try { req = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)) }
  catch { return error(-32700, 'Parse error') }
  if (!object(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return error(-32600, 'Invalid Request')
  }
  const { id, method, params = {} } = req
  if (id === undefined) return
  if (typeof id !== 'string' && !Number.isInteger(id)) return error(-32600, 'Invalid Request')
  if (!object(params)) return error(-32602, 'Invalid params', id)
  let result
  switch (method) {
    case 'initialize':
      result = {
        protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
        serverInfo: { name: 'chatgpt-account-migrator', version: '0.1.0' },
        capabilities: { tools: { listChanged: false } }
      }
      break
    case 'ping': result = {}; break
    case 'tools/list': result = { tools }; break
    case 'tools/call': {
      const args = params.arguments === undefined ? {} : params.arguments
      if (!object(args)) return error(-32602, 'Invalid params', id)
      try {
        const value = run(params.name, { lang, ...args })
        result = { content: [{ type: 'text', text: JSON.stringify(value) }] }
      } catch (e) {
        if (e instanceof TypeError) return error(-32602, 'Invalid tool name or arguments', id)
        result = { isError: true, content: [{ type: 'text', text: 'Empty or oversized input. 请检查内容和大小。' }] }
      }
      break
    }
    default: return error(-32601, 'Method not found', id)
  }
  return { jsonrpc: '2.0', id, result }
}

// Count bytes until a full frame is available, including across UTF-8 boundaries.
export async function* frames(input) {
  const max = 2 * 1024 * 1024
  let mode = 'line', remaining = 0, size = 0, parts = [], headerSize = 0
  const reset = () => { size = 0; parts = [] }
  for await (let chunk of input) {
    while (chunk.length) {
      if (mode === 'body') {
        const count = Math.min(remaining, chunk.length)
        parts.push(chunk.subarray(0, count))
        chunk = chunk.subarray(count)
        remaining -= count
        if (!remaining) {
          yield { framed: true, body: Buffer.concat(parts) }
          reset()
          mode = 'line'
        }
        continue
      }
      const lf = chunk.indexOf(10)
      const count = lf < 0 ? chunk.length : lf + 1
      size += count
      if (size <= max) parts.push(chunk.subarray(0, count))
      chunk = chunk.subarray(count)
      if (lf < 0) continue
      if (size > max) {
        yield { framed: mode === 'headers' }
        reset()
        mode = 'line'
        continue
      }
      const line = Buffer.concat(parts)
      reset()
      const str = line.toString().trim()
      if (mode === 'headers') {
        headerSize += line.length
        if (str && headerSize <= 8192 && /^Content-Type:/i.test(str)) continue
        if (!str && remaining > 0 && remaining <= max) {
          mode = 'body'
          continue
        }
        yield { framed: true }
        mode = 'line'
        if (!str) continue
      }
      if (/^Content-Length:/i.test(str)) {
        headerSize = line.length
        remaining = Number(/^Content-Length:\s*(\d+)$/i.exec(str)?.[1])
        mode = 'headers'
      } else if (str) yield { framed: false, body: line.subarray(0, -1) }
    }
  }
  if (mode !== 'line') yield { framed: true }
  else if (size) yield { framed: false, body: size <= max ? Buffer.concat(parts) : undefined }
}

export async function serve(lang) {
  for await (const { body, framed } of frames(process.stdin)) {
    const reply = body ? respond(body, lang) : error(-32700, 'Parse error')
    if (!reply) continue
    const json = JSON.stringify(reply)
    const msg = framed ? 'Content-Length: ' + Buffer.byteLength(json) + '\r\n\r\n' + json : json + '\n'
    if (!process.stdout.write(msg)) await once(process.stdout, 'drain')
  }
}
