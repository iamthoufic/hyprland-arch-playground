import type { Shell } from './shell'

export type TuiSpec =
  | { type: 'nano'; path: string; root: boolean; vim?: boolean }
  | { type: 'pager'; title: string; text: string }
  | { type: 'btop' }
  | { type: 'htop' }
  | { type: 'cmatrix' }
  | { type: 'sl' }

export interface TermIO {
  write(s: string): void
  readLine(prompt: string, opts?: { hidden?: boolean }): Promise<string | null>
  openTui(spec: TuiSpec): Promise<void>
  clear(): void
  cols(): number
  close(): void
  headless: boolean
}

export type Ctx = {
  name: string
  args: string[]
  stdin: string | null
  isTTY: boolean
  out: (s: string) => void
  err: (s: string) => void
  root: boolean
  cwd: string
  shell: Shell
  io: TermIO
  signal: AbortSignal
  sleep: (ms: number) => Promise<void>
}

export type Command = (ctx: Ctx) => Promise<number> | number

export class Aborted extends Error {}

export function parseFlags(args: string[], withValue: string[] = []) {
  const flags = new Set<string>()
  const values: Record<string, string> = {}
  const rest: string[] = []
  let stop = false
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (stop || a === '-' || !a.startsWith('-')) {
      rest.push(a)
      continue
    }
    if (a === '--') { stop = true; continue }
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=')
      if (v !== undefined) values[k] = v
      else if (withValue.includes(k)) values[k] = args[++i] ?? ''
      else flags.add(k)
      continue
    }
    const letters = a.slice(1)
    for (let j = 0; j < letters.length; j++) {
      const l = letters[j]
      if (withValue.includes(l)) {
        values[l] = letters.slice(j + 1) || args[++i] || ''
        break
      }
      flags.add(l)
    }
  }
  return { flags, values, rest }
}
