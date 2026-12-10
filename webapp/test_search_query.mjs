import assert from 'node:assert/strict'
import { searchTokens, searchIndexTerms, matchesSearchTokens, highlightSearchTokens } from './src/search-query.js'

assert.deepEqual(searchTokens('  A   B\t中文　测试  '), ['a', 'b', '中文', '测试'])
assert.deepEqual(searchIndexTerms(searchTokens('A B')), ['a', 'b'])
assert.deepEqual(searchIndexTerms(searchTokens('编程 大赛')), ['编程', '大赛'])
assert.deepEqual(searchIndexTerms(searchTokens('游戏开发')), ['游戏', '戏开', '开发'])

assert.equal(matchesSearchTokens(searchTokens('A B'), ['BASIC', 'A game']), true)
assert.equal(matchesSearchTokens(searchTokens('A B'), ['A game', 'no match']), false)
assert.equal(matchesSearchTokens(searchTokens('编程 大赛'), ['步步高编程大赛']), true)
assert.equal(matchesSearchTokens(searchTokens('编程 大赛'), ['编程活动']), false)

assert.deepEqual(highlightSearchTokens('A系列BASIC', searchTokens('A B')), [
  { text: 'A', match: true },
  { text: '系列', match: false },
  { text: 'BA', match: true },
  { text: 'SIC', match: false },
])
assert.deepEqual(highlightSearchTokens('编程大赛', searchTokens('编程 大赛')), [
  { text: '编程大赛', match: true },
])

console.log('search-query tests passed')
