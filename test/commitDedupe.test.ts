import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dedupeCommitsBySha } from '../src/core/commitDedupe.ts'
import type { StoredCommit } from '../src/core/types.ts'

function commit(partial: Partial<StoredCommit> & Pick<StoredCommit, 'sha'>): StoredCommit {
  return {
    id: partial.id || partial.sha,
    accountId: partial.accountId || 'a1',
    repoId: partial.repoId || 'r1',
    repoName: partial.repoName || 'repo',
    sha: partial.sha,
    shortId: partial.shortId || partial.sha.slice(0, 7),
    title: partial.title || 't',
    message: partial.message || 't',
    authorName: partial.authorName || 'n',
    authorEmail: partial.authorEmail || 'e@x.com',
    committedAt: partial.committedAt || '2026-01-02T00:00:00.000Z',
    webUrl: partial.webUrl || '',
    syncedAt: partial.syncedAt || '2026-01-02T00:00:00.000Z',
    additions: partial.additions,
    deletions: partial.deletions,
    filesChanged: partial.filesChanged
  }
}

test('dedupeCommitsBySha keeps first order and prefers stats', () => {
  const a = commit({
    sha: 'abc',
    accountId: 'local',
    committedAt: '2026-01-03T00:00:00.000Z'
  })
  const b = commit({
    sha: 'abc',
    accountId: 'remote',
    committedAt: '2026-01-02T00:00:00.000Z',
    additions: 3,
    deletions: 1
  })
  const c = commit({
    sha: 'def',
    accountId: 'local',
    committedAt: '2026-01-01T00:00:00.000Z'
  })
  const out = dedupeCommitsBySha([a, b, c])
  assert.equal(out.length, 2)
  assert.equal(out[0].sha, 'abc')
  assert.equal(out[0].accountId, 'remote')
  assert.equal(out[0].additions, 3)
  assert.equal(out[1].sha, 'def')
})

test('dedupeCommitsBySha keeps first when both lack stats', () => {
  const a = commit({ sha: 'abc', accountId: 'a' })
  const b = commit({ sha: 'abc', accountId: 'b' })
  const out = dedupeCommitsBySha([a, b])
  assert.equal(out.length, 1)
  assert.equal(out[0].accountId, 'a')
})
