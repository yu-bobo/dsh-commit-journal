import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveSyncBranches } from '../src/core/repoBranches.ts'

describe('resolveSyncBranches', () => {
  const base = {
    id: 'acc',
    name: 't',
    mode: 'local' as const,
    provider: 'local' as const,
    authorFilters: [],
    defaultBranch: 'master',
    watchedRepoIds: [],
    repoBranches: {} as Record<string, string[]>,
    createdAt: '',
    updatedAt: ''
  }

  it('无覆盖时用仓库默认分支', () => {
    assert.deepEqual(
      resolveSyncBranches(base, { id: 'r1', defaultBranch: 'main' }),
      ['main']
    )
  })

  it('无仓库默认时回退账号 defaultBranch', () => {
    assert.deepEqual(resolveSyncBranches(base, { id: 'r1' }), ['master'])
  })

  it('有覆盖时精确返回列表', () => {
    const account = {
      ...base,
      repoBranches: { r1: ['main', 'feat/x'] }
    }
    assert.deepEqual(resolveSyncBranches(account, { id: 'r1', defaultBranch: 'main' }), [
      'main',
      'feat/x'
    ])
  })

  it('空数组覆盖等同无覆盖', () => {
    const account = { ...base, repoBranches: { r1: [] } }
    assert.deepEqual(
      resolveSyncBranches(account, { id: 'r1', defaultBranch: 'develop' }),
      ['develop']
    )
  })
})
