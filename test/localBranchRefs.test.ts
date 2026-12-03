import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mergeLocalBranchRefs } from '../src/providers/local/branchRefs.ts'

describe('mergeLocalBranchRefs', () => {
  it('保留本地 heads，跳过同名 remote-tracking', () => {
    assert.deepEqual(
      mergeLocalBranchRefs(['master', 'feat', 'origin/master', 'origin/feat'], 'master'),
      ['master', 'feat']
    )
  })

  it('远程独有分支保留 origin/ 前缀', () => {
    assert.deepEqual(
      mergeLocalBranchRefs(['master', 'origin/master', 'origin/only-remote'], 'master'),
      ['master', 'origin/only-remote']
    )
  })

  it('跳过 origin/HEAD', () => {
    assert.deepEqual(
      mergeLocalBranchRefs(['origin/HEAD', 'origin/main'], 'main'),
      ['origin/main']
    )
  })

  it('无匹配时补上 defaultBranch', () => {
    assert.deepEqual(mergeLocalBranchRefs(['feat'], 'master'), ['master', 'feat'])
  })
})
