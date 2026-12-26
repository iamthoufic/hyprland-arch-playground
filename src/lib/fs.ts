// Virtual filesystem shared by the terminal, file manager and editor.

export type FileNode = {
  type: 'file'
  content: string
  mode: number
  owner: string
  mtime: number
}
export type DirNode = {
  type: 'dir'
  children: Record<string, Node>
  mode: number
  owner: string
  mtime: number
}
export type Node = FileNode | DirNode

export const HOME = '/home/arch'

export class FsError extends Error {}

export function normalize(path: string, cwd = '/'): string {
  if (path === '~' || path.startsWith('~/')) path = HOME + path.slice(1)
  const abs = path.startsWith('/') ? path : (cwd === '/' ? '' : cwd) + '/' + path
  const out: string[] = []
  for (const part of abs.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return '/' + out.join('/')
}

export function dirname(p: string) {
  const n = normalize(p)
  if (n === '/') return '/'
  const i = n.lastIndexOf('/')
  return i <= 0 ? '/' : n.slice(0, i)
}
export function basename(p: string) {
  const n = normalize(p)
  if (n === '/') return '/'
  return n.slice(n.lastIndexOf('/') + 1)
}

export function prettyPath(p: string) {
  if (p === HOME) return '~'
  if (p.startsWith(HOME + '/')) return '~' + p.slice(HOME.length)
  return p
}

export function modeString(n: Node) {
  const m = n.mode
  const bits = ['r', 'w', 'x']
  let s = n.type === 'dir' ? 'd' : '-'
  for (let i = 8; i >= 0; i--) s += m & (1 << i) ? bits[(8 - i) % 3] : '-'
  return s
}

export function nodeSize(n: Node): number {
  if (n.type === 'file') return new Blob([n.content]).size
  return 4096
}

export class VFS {
  root: DirNode
  private listeners = new Set<() => void>()
  version = 0

  constructor(root: DirNode) {
    this.root = root
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  changed() {
    this.version++
    this.listeners.forEach((l) => l())
  }

  get(path: string): Node | null {
    const p = normalize(path)
    if (p === '/') return this.root
    let cur: Node = this.root
    for (const part of p.slice(1).split('/')) {
      if (cur.type !== 'dir') return null
      const next: Node | undefined = cur.children[part]
      if (!next) return null
      cur = next
    }
    return cur
  }
  exists(path: string) {
    return this.get(path) !== null
  }
  isDir(path: string) {
    return this.get(path)?.type === 'dir'
  }

  /** Can this user write inside `path` (a directory or file)? */
  canWrite(path: string, root: boolean) {
    if (root) return true
    const p = normalize(path)
    if (p === '/tmp') return true // root owns it, but it is world-writable (1777)
    if (p === HOME || p.startsWith(HOME + '/') || p.startsWith('/tmp/')) {
      const n = this.get(p)
      if (n && n.owner === 'root') return false
      return true
    }
    return false
  }

  list(path: string): [string, Node][] {
    const n = this.get(path)
    if (!n) throw new FsError(`cannot access '${path}': No such file or directory`)
    if (n.type !== 'dir') return [[basename(path), n]]
    return Object.entries(n.children).sort((a, b) => a[0].localeCompare(b[0]))
  }

  read(path: string): string {
    const n = this.get(path)
    if (!n) throw new FsError(`${path}: No such file or directory`)
    if (n.type === 'dir') throw new FsError(`${path}: Is a directory`)
    return n.content
  }

  private parentDir(path: string): DirNode {
    const parent = this.get(dirname(path))
    if (!parent) throw new FsError(`cannot create '${path}': No such file or directory`)
    if (parent.type !== 'dir') throw new FsError(`cannot create '${path}': Not a directory`)
    return parent
  }

  write(path: string, content: string, opts: { append?: boolean; root?: boolean; owner?: string } = {}) {
    const p = normalize(path)
    const existing = this.get(p)
    if (existing?.type === 'dir') throw new FsError(`${path}: Is a directory`)
    if (!this.canWrite(existing ? p : dirname(p), !!opts.root)) throw new FsError(`${path}: Permission denied`)
    if (existing && existing.type === 'file') {
      existing.content = opts.append ? existing.content + content : content
      existing.mtime = Date.now()
    } else {
      const parent = this.parentDir(p)
      parent.children[basename(p)] = {
        type: 'file',
        content,
        mode: 0o644,
        owner: opts.owner ?? (opts.root ? 'root' : 'arch'),
        mtime: Date.now(),
      }
      parent.mtime = Date.now()
    }
    this.changed()
  }

  touch(path: string, root = false) {
    const n = this.get(path)
    if (n) {
      if (!this.canWrite(path, root)) throw new FsError(`cannot touch '${path}': Permission denied`)
      n.mtime = Date.now()
      this.changed()
      return
    }
    if (!this.canWrite(dirname(path), root)) throw new FsError(`cannot touch '${path}': Permission denied`)
    this.write(path, '', { root })
  }

  mkdir(path: string, opts: { parents?: boolean; root?: boolean } = {}) {
    const p = normalize(path)
    if (this.exists(p)) {
      if (opts.parents && this.isDir(p)) return
      throw new FsError(`cannot create directory '${path}': File exists`)
    }
    if (opts.parents) {
      const parts = p.slice(1).split('/')
      let cur = ''
      for (const part of parts) {
        cur += '/' + part
        if (!this.exists(cur)) this.mkdir(cur, { root: opts.root })
        else if (!this.isDir(cur)) throw new FsError(`cannot create directory '${path}': Not a directory`)
      }
      return
    }
    if (!this.exists(dirname(p))) throw new FsError(`cannot create directory '${path}': No such file or directory`)
    if (!this.canWrite(dirname(p), !!opts.root)) throw new FsError(`cannot create directory '${path}': Permission denied`)
    const parent = this.parentDir(p)
    parent.children[basename(p)] = {
      type: 'dir',
      children: {},
      mode: 0o755,
      owner: opts.root ? 'root' : 'arch',
      mtime: Date.now(),
    }
    this.changed()
  }

  remove(path: string, opts: { recursive?: boolean; root?: boolean; dirOnly?: boolean } = {}) {
    const p = normalize(path)
    if (p === '/') throw new FsError(`it is dangerous to operate recursively on '/'`)
    const n = this.get(p)
    if (!n) throw new FsError(`cannot remove '${path}': No such file or directory`)
    if (n.type === 'dir' && !opts.recursive && !opts.dirOnly) throw new FsError(`cannot remove '${path}': Is a directory`)
    if (opts.dirOnly && n.type === 'dir' && Object.keys(n.children).length) throw new FsError(`failed to remove '${path}': Directory not empty`)
    if (!this.canWrite(dirname(p), !!opts.root) || (!opts.root && n.owner === 'root'))
      throw new FsError(`cannot remove '${path}': Permission denied`)
    const parent = this.get(dirname(p)) as DirNode
    delete parent.children[basename(p)]
    parent.mtime = Date.now()
    this.changed()
  }

  copy(src: string, dest: string, opts: { recursive?: boolean; root?: boolean } = {}) {
    const s = this.get(src)
    if (!s) throw new FsError(`cannot stat '${src}': No such file or directory`)
    if (s.type === 'dir' && !opts.recursive) throw new FsError(`-r not specified; omitting directory '${src}'`)
    let target = normalize(dest)
    if (this.isDir(target)) target = normalize(basename(src), target)
    if (!this.canWrite(dirname(target), !!opts.root)) throw new FsError(`cannot create '${dest}': Permission denied`)
    if (normalize(src) === target) throw new FsError(`'${src}' and '${dest}' are the same file`)
    const parent = this.parentDir(target)
    const clone = structuredClone(s)
    const own = (n: Node) => {
      n.owner = opts.root ? 'root' : 'arch'
      n.mtime = Date.now()
      if (n.type === 'dir') Object.values(n.children).forEach(own)
    }
    own(clone)
    parent.children[basename(target)] = clone
    this.changed()
  }

  move(src: string, dest: string, root = false) {
    const ps = normalize(src)
    const s = this.get(ps)
    if (!s) throw new FsError(`cannot stat '${src}': No such file or directory`)
    let target = normalize(dest)
    if (this.isDir(target)) target = normalize(basename(ps), target)
    if (target === ps) return
    if (target.startsWith(ps + '/')) throw new FsError(`cannot move '${src}' to a subdirectory of itself`)
    if (!this.canWrite(dirname(ps), root) || !this.canWrite(dirname(target), root))
      throw new FsError(`cannot move '${src}' to '${dest}': Permission denied`)
    const parent = this.parentDir(target)
    const oldParent = this.get(dirname(ps)) as DirNode
    delete oldParent.children[basename(ps)]
    parent.children[basename(target)] = s
    s.mtime = Date.now()
    this.changed()
  }

  chmod(path: string, mode: number, root = false) {
    const n = this.get(path)
    if (!n) throw new FsError(`cannot access '${path}': No such file or directory`)
    if (!root && n.owner !== 'arch') throw new FsError(`changing permissions of '${path}': Operation not permitted`)
    n.mode = mode
    this.changed()
  }

  /** Walk all nodes under a path. */
  walk(path: string, fn: (p: string, n: Node) => void) {
    const start = this.get(path)
    if (!start) return
    const rec = (p: string, n: Node) => {
      fn(p, n)
      if (n.type === 'dir') for (const [k, c] of Object.entries(n.children)) rec(p === '/' ? '/' + k : p + '/' + k, c)
    }
    rec(normalize(path), start)
  }

  serialize() {
    return JSON.stringify(this.root)
  }
}
