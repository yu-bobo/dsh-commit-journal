import assert from 'node:assert/strict'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  resolveDefaultDataRoot,
  resolveDshHome
} from '../src/core/dataRoot.ts'

test('resolveDshHome uses DSH_HOME then ~/.dsh', () => {
  assert.equal(resolveDshHome({ DSH_HOME: 'F:/custom-dsh' }), 'F:/custom-dsh')
  assert.equal(resolveDshHome({ DSH_HOME: '  ' }), join(homedir(), '.dsh'))
  assert.equal(resolveDshHome({}), join(homedir(), '.dsh'))
})

test('resolveDefaultDataRoot prefers DSH_COMMIT_JOURNAL_HOME', () => {
  assert.equal(
    resolveDefaultDataRoot({
      DSH_COMMIT_JOURNAL_HOME: 'F:/override',
      DSH_HOME: 'F:/custom-dsh'
    }),
    'F:/override'
  )
  assert.equal(
    resolveDefaultDataRoot({ DSH_HOME: 'F:/custom-dsh' }),
    join('F:/custom-dsh', 'commit-journal')
  )
  assert.equal(resolveDefaultDataRoot({}), join(homedir(), '.dsh', 'commit-journal'))
})
