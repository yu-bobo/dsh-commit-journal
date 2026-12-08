import { spawn } from 'child_process'
import { mkdirSync } from 'fs'

/**
 * 用系统文件管理器打开本地路径（目录不存在则先创建）
 */
export function openPathInFileManager(target: string): string {
  const path = String(target || '').trim()
  if (!path) throw new Error('路径为空')
  mkdirSync(path, { recursive: true })

  if (process.platform === 'win32') {
    // explorer 常返回非 0，detached 避免阻塞
    spawn('explorer', [path], { detached: true, stdio: 'ignore' }).unref()
  } else if (process.platform === 'darwin') {
    spawn('open', [path], { detached: true, stdio: 'ignore' }).unref()
  } else {
    spawn('xdg-open', [path], { detached: true, stdio: 'ignore' }).unref()
  }
  return path
}
