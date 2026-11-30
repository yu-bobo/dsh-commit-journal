import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gitShowDiffArgs } from '../src/providers/local/showArgs.ts'

test('commit sha stays a revision, not a pathspec', () => {
  const args = gitShowDiffArgs('abc123')
  const dash = args.indexOf('--')
  const sha = args.indexOf('abc123')
  assert.ok(sha > 0)
  assert.ok(dash > sha)
  assert.equal(args[0], 'show')
  assert.ok(args.includes('--first-parent'))
  assert.ok(args.includes('-m'))
})
