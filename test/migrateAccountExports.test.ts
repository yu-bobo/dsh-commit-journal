import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { migrateAccountExportDirs } from '../src/core/exportLayout.ts'

test('migrateAccountExportDirs moves uuid dirs under accounts/', () => {
  const root = mkdtempSync(join(tmpdir(), 'cj-exports-'))
  try {
    const id = 'acf52c49-8c96-47c8-85bc-0aeedba75dc9'
    mkdirSync(join(root, id), { recursive: true })
    writeFileSync(join(root, id, '2026-01-01.md'), '# day\n', 'utf8')
    mkdirSync(join(root, 'reports'), { recursive: true })
    writeFileSync(join(root, 'reports', 'keep.txt'), 'x', 'utf8')
    mkdirSync(join(root, 'not-a-uuid'), { recursive: true })

    migrateAccountExportDirs(root)

    assert.equal(existsSync(join(root, id)), false)
    assert.equal(existsSync(join(root, 'accounts', id, '2026-01-01.md')), true)
    assert.equal(existsSync(join(root, 'reports', 'keep.txt')), true)
    assert.equal(existsSync(join(root, 'not-a-uuid')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
