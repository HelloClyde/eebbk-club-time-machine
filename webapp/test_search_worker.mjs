import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

let respond
let requestId = 0
globalThis.self = { postMessage: data => respond(data) }
globalThis.fetch = async input => {
  const match = new URL(input).pathname.match(/\/archive\/(.+)$/)
  if (!match) return new Response(null, { status: 404 })
  try {
    return new Response(await readFile(new URL(`./public/archive/${match[1]}`, import.meta.url)), { status: 200 })
  } catch {
    return new Response(null, { status: 404 })
  }
}
await import('./src/archive-worker.js')

async function search(params) {
  const result = new Promise(resolve => { respond = resolve })
  self.onmessage({ data: { id: ++requestId, params: { page: 1, page_size: 30, ...params } } })
  const message = await result
  if (message.error) throw new Error(message.error)
  return message.result
}

const title = await search({ q: '酷奇 历险', scope: 'title' })
assert.ok(title.total > 0)
assert.ok(title.items.every(row => row.title.includes('酷奇') && row.title.includes('历险')))

const author = await search({ q: 'kyo 2005', scope: 'author' })
assert.ok(author.total > 0)
assert.ok(author.items.every(row => row.author.toLowerCase().includes('kyo') && row.author.includes('2005')))

const letters = await search({ q: 'A B', scope: 'title', year: '2008' })
assert.ok(letters.total > 0)
assert.ok(letters.items.every(row => row.title.toLowerCase().includes('a') && row.title.toLowerCase().includes('b')))

const body = await search({ q: '第二届 工具包', scope: 'body', year: '2008' })
assert.ok(body.total > 0)

const all = await search({ q: '酷奇 历险', scope: 'all' })
assert.ok(all.total >= title.total)

const through2008 = await search({ year: '2008' })
assert.ok(through2008.total > 0)
assert.ok(through2008.items.some(row => Number(row.publish_time.slice(0, 4)) === 2008))
assert.ok(through2008.items.every(row => Number(row.publish_time.slice(0, 4)) <= 2008))

console.log('search-worker archive tests passed')
