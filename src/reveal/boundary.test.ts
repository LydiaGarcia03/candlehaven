import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '..', '..')
const src = path.join(root, 'src')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(ts|tsx|js|mjs)$/.test(entry.name) ? [full] : []
  })
}

describe('src/reveal/ is the only door to the game data', () => {
  it('no file outside src/reveal/ mentions src/data/gh/ nor the goals, dynamic imports included', () => {
    const offenders = sourceFiles(src)
      .filter((file) => !file.startsWith(path.join(src, 'reveal')) && !file.startsWith(path.join(src, 'data')))
      .filter((file) => /data\/(gh|goals)/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(root, file))
    expect(offenders).toEqual([])
  })

  it('the lint rule blocks an import of the data outside src/reveal/', () => {
    const probe = path.join(src, 'features', `lint-probe-${process.pid}.ts`)
    fs.writeFileSync(probe, "import labels from '../data/gh/labels.json'\nexport const probe = labels\n")
    try {
      let output = ''
      try {
        execFileSync(process.execPath, [path.join(root, 'node_modules', 'oxlint', 'bin', 'oxlint'), probe], {
          cwd: root,
          encoding: 'utf8',
          stdio: 'pipe',
        })
      } catch (error) {
        output = String((error as { stdout?: string }).stdout ?? '')
      }
      expect(output).toContain('no-restricted-imports')
    } finally {
      fs.rmSync(probe, { force: true })
    }
  })
})
