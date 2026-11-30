// sha 必须在 -- 前面。写在后面时 git 把它当成路径，退出码 0 且没有 diff
export function gitShowDiffArgs(sha: string): string[] {
  return [
    'show',
    '--format=',
    '--find-renames',
    '-U3',
    '--no-color',
    '--no-ext-diff',
    '-m',
    '--first-parent',
    sha,
    '--'
  ]
}
