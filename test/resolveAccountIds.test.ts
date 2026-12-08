import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertKnownAccountIds,
  normalizeAccountIdInput
} from '../src/core/resolveAccountIds.ts'

test('normalizeAccountIdInput accepts array and comma string', () => {
  assert.deepEqual(normalizeAccountIdInput([' a ', '', 'b']), ['a', 'b'])
  assert.deepEqual(normalizeAccountIdInput('a, b，c'), ['a', 'b', 'c'])
  assert.deepEqual(normalizeAccountIdInput(undefined), [])
  assert.deepEqual(normalizeAccountIdInput(''), [])
})

test('assertKnownAccountIds dedupes and validates', () => {
  assert.deepEqual(assertKnownAccountIds(['a', 'a', 'b'], ['a', 'b', 'c']), ['a', 'b'])
  assert.throws(() => assertKnownAccountIds(['a', 'x'], ['a', 'b']), /账号不存在：x/)
})
