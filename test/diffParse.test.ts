import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  MAX_DIFF_FILES,
  MAX_PATCH_BYTES,
  fileFromUnifiedPatch,
  parseGitDiff
} from '../src/core/diffParse.ts'

test('modified file keeps context and line numbers', () => {
  const diff = parseGitDiff(
    [
      'diff --git a/src/a.ts b/src/a.ts',
      'index 111..222 100644',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -1,3 +1,3 @@',
      ' keep',
      '-old line',
      '+new line',
      ' tail',
      '\\ No newline at end of file'
    ].join('\n')
  )
  assert.equal(diff.files.length, 1)
  const file = diff.files[0]
  assert.equal(file.status, 'modified')
  assert.equal(file.path, 'src/a.ts')
  assert.equal(file.oldPath, undefined)
  assert.equal(file.additions, 1)
  assert.equal(file.deletions, 1)
  assert.equal(file.hunks.length, 1)
  assert.deepEqual(
    file.hunks[0].lines.map((line) => [line.type, line.oldNo ?? null, line.newNo ?? null, line.text]),
    [
      ['context', 1, 1, 'keep'],
      ['del', 2, null, 'old line'],
      ['add', null, 2, 'new line'],
      ['context', 3, 3, 'tail']
    ]
  )
})

test('new file', () => {
  const diff = parseGitDiff(
    [
      'diff --git a/added.txt b/added.txt',
      'new file mode 100644',
      'index 0000000..abc',
      '--- /dev/null',
      '+++ b/added.txt',
      '@@ -0,0 +1,2 @@',
      '+hello',
      '+world'
    ].join('\n')
  )
  const file = diff.files[0]
  assert.equal(file.status, 'added')
  assert.equal(file.path, 'added.txt')
  assert.equal(file.additions, 2)
  assert.equal(file.deletions, 0)
  assert.equal(file.hunks[0].lines[0].newNo, 1)
  assert.equal(file.hunks[0].lines[1].text, 'world')
})

test('deleted file', () => {
  const diff = parseGitDiff(
    [
      'diff --git a/gone.txt b/gone.txt',
      'deleted file mode 100644',
      'index abc..0000000',
      '--- a/gone.txt',
      '+++ /dev/null',
      '@@ -1,2 +0,0 @@',
      '-hello',
      '-world'
    ].join('\n')
  )
  const file = diff.files[0]
  assert.equal(file.status, 'deleted')
  assert.equal(file.path, 'gone.txt')
  assert.equal(file.additions, 0)
  assert.equal(file.deletions, 2)
  assert.equal(file.hunks[0].lines[0].oldNo, 1)
})

test('rename keeps old path and a content hunk', () => {
  const diff = parseGitDiff(
    [
      'diff --git a/old.ts b/new.ts',
      'similarity index 90%',
      'rename from old.ts',
      'rename to new.ts',
      'index 111..222 100644',
      '--- a/old.ts',
      '+++ b/new.ts',
      '@@ -1,3 +1,3 @@',
      ' line',
      '-old',
      '+new',
      ' line'
    ].join('\n')
  )
  const file = diff.files[0]
  assert.equal(file.status, 'renamed')
  assert.equal(file.path, 'new.ts')
  assert.equal(file.oldPath, 'old.ts')
  assert.equal(file.additions, 1)
  assert.equal(file.deletions, 1)
})

test('binary file has no hunks', () => {
  const diff = parseGitDiff(
    [
      'diff --git a/a.png b/a.png',
      'new file mode 100644',
      'index 0000000..1111111',
      'Binary files /dev/null and b/a.png differ'
    ].join('\n')
  )
  const file = diff.files[0]
  assert.equal(file.status, 'added')
  assert.equal(file.path, 'a.png')
  assert.equal(file.binary, true)
  assert.equal(file.hunks.length, 0)
  assert.equal(file.tooLarge, undefined)
})

test('oversized patch is marked tooLarge and not parsed', () => {
  const body = '+' + 'a'.repeat(MAX_PATCH_BYTES + 50)
  const diff = parseGitDiff(
    [
      'diff --git a/big.txt b/big.txt',
      '--- a/big.txt',
      '+++ b/big.txt',
      '@@ -1 +1 @@',
      '-x',
      body
    ].join('\n')
  )
  const file = diff.files[0]
  assert.equal(file.tooLarge, true)
  assert.equal(file.hunks.length, 0)
  assert.equal(file.path, 'big.txt')
})

test('file list stops at the platform cap', () => {
  const parts: string[] = []
  for (let i = 0; i < MAX_DIFF_FILES + 1; i++) {
    parts.push(`diff --git a/f${i}.txt b/f${i}.txt`)
    parts.push('--- /dev/null')
    parts.push(`+++ b/f${i}.txt`)
    parts.push('@@ -0,0 +1 @@')
    parts.push('+x')
  }
  const diff = parseGitDiff(parts.join('\n'))
  assert.equal(diff.truncated, true)
  assert.equal(diff.files.length, MAX_DIFF_FILES)
  assert.equal(diff.files[0].path, 'f0.txt')
})

test('quoted paths and hunk-only patches', () => {
  const diff = parseGitDiff(
    [
      'diff --git "a/foo bar.ts" "b/foo bar.ts"',
      '--- "a/foo bar.ts"',
      '+++ "b/foo bar.ts"',
      '@@ -1 +1 @@',
      '-a',
      '+b'
    ].join('\n')
  )
  assert.equal(diff.files[0].path, 'foo bar.ts')
  assert.equal(diff.files[0].additions, 1)

  const file = fileFromUnifiedPatch({
    path: 'src/a.ts',
    status: 'modified',
    patch: '@@ -1 +1 @@\n-a\n+b\n'
  })
  assert.equal(file.hunks.length, 1)
  assert.equal(file.hunks[0].lines[1].text, 'b')
  assert.equal(file.hunks[0].lines[1].newNo, 1)
})
