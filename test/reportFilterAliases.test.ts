import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authorMatchesAny } from '../src/core/authorMatch.ts'

test('authorMatchesAny matches email or name substring', () => {
  assert.equal(authorMatchesAny('Alice', 'a@work.com', ['a@work.com']), true)
  assert.equal(authorMatchesAny('Alice', 'a@personal.com', ['personal']), true)
  assert.equal(authorMatchesAny('Bob', 'b@x.com', ['a@work.com', 'personal']), false)
})

test('authorMatchesAny empty needles is false', () => {
  assert.equal(authorMatchesAny('Alice', 'a@x.com', []), false)
})

test('include then exclude semantics via authorMatchesAny', () => {
  const include = ['work.com']
  const exclude = ['bot']
  const keep = (name: string, email: string) =>
    authorMatchesAny(name, email, include) && !authorMatchesAny(name, email, exclude)
  assert.equal(keep('Alice', 'a@work.com'), true)
  assert.equal(keep('Alice Bot', 'bot@work.com'), false)
  assert.equal(keep('Eve', 'e@other.com'), false)
})
