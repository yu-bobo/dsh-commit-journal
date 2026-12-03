import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mergeBranchLists } from '../src/core/commitBranches.ts'

describe('mergeBranchLists', () => {
  it('合并并去重保序', () => {
    assert.deepEqual(mergeBranchLists(['master'], ['master', 'feat/x'], ['develop']), [
      'master',
      'feat/x',
      'develop'
    ])
  })

  it('忽略空值', () => {
    assert.deepEqual(mergeBranchLists(undefined, [' main '], null, ['']), ['main'])
  })
})
