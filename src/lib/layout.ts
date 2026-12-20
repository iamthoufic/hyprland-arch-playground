// Dwindle tiling: a binary tree per workspace.

export type LNode =
  | { kind: 'leaf'; id: string }
  | { kind: 'split'; a: LNode; b: LNode; ratio: number; flip: boolean }

export type Rect = { x: number; y: number; w: number; h: number }

export function insertLeaf(tree: LNode | null, id: string, target?: string | null): LNode {
  const leaf: LNode = { kind: 'leaf', id }
  if (!tree) return leaf
  // split the focused (target) leaf, or the last leaf if no target
  const targetId = target && contains(tree, target) ? target : lastLeaf(tree)
  const rec = (n: LNode): LNode => {
    if (n.kind === 'leaf') return n.id === targetId ? { kind: 'split', a: n, b: leaf, ratio: 0.5, flip: false } : n
    return { ...n, a: rec(n.a), b: rec(n.b) }
  }
  return rec(tree)
}

export function removeLeaf(tree: LNode | null, id: string): LNode | null {
  if (!tree) return null
  if (tree.kind === 'leaf') return tree.id === id ? null : tree
  const a = removeLeaf(tree.a, id)
  const b = removeLeaf(tree.b, id)
  if (!a) return b
  if (!b) return a
  return { ...tree, a, b }
}

export function contains(tree: LNode | null, id: string): boolean {
  if (!tree) return false
  if (tree.kind === 'leaf') return tree.id === id
  return contains(tree.a, id) || contains(tree.b, id)
}

function lastLeaf(tree: LNode): string {
  return tree.kind === 'leaf' ? tree.id : lastLeaf(tree.b)
}

export function leaves(tree: LNode | null): string[] {
  if (!tree) return []
  if (tree.kind === 'leaf') return [tree.id]
  return [...leaves(tree.a), ...leaves(tree.b)]
}

export function swapLeaves(tree: LNode, x: string, y: string): LNode {
  if (tree.kind === 'leaf') return tree.id === x ? { kind: 'leaf', id: y } : tree.id === y ? { kind: 'leaf', id: x } : tree
  return { ...tree, a: swapLeaves(tree.a, x, y), b: swapLeaves(tree.b, x, y) }
}

/** Toggle split direction of the split that directly holds `id`. */
export function toggleSplit(tree: LNode, id: string): LNode {
  if (tree.kind === 'leaf') return tree
  if ((tree.a.kind === 'leaf' && tree.a.id === id) || (tree.b.kind === 'leaf' && tree.b.id === id)) return { ...tree, flip: !tree.flip }
  return { ...tree, a: toggleSplit(tree.a, id), b: toggleSplit(tree.b, id) }
}

/** Grow/shrink the window: adjusts the deepest split on that axis that holds it. */
export function resizeLeaf(tree: LNode, id: string, dx: number, dy: number, area: Rect): LNode {
  const rec = (n: LNode, r: Rect): [LNode, boolean] => {
    if (n.kind === 'leaf') return [n, false]
    const [ra, rb] = splitRect(r, n)
    const inA = contains(n.a, id)
    if (!inA && !contains(n.b, id)) return [n, false]
    const [child, handled] = inA ? rec(n.a, ra) : rec(n.b, rb)
    const next: LNode = inA ? { ...n, a: child } : { ...n, b: child }
    if (handled) return [next, true]
    const delta = isHorizontal(n, r) ? dx / r.w : dy / r.h
    if (!delta) return [next, false]
    next.ratio = Math.min(0.85, Math.max(0.15, n.ratio + (inA ? delta : -delta)))
    return [next, true]
  }
  return rec(tree, area)[0]
}

function isHorizontal(n: { flip: boolean }, r: Rect) {
  const byAspect = r.w >= r.h
  return n.flip ? !byAspect : byAspect
}

function splitRect(r: Rect, n: { ratio: number; flip: boolean }): [Rect, Rect] {
  if (isHorizontal(n, r)) {
    const w = r.w * n.ratio
    return [{ x: r.x, y: r.y, w, h: r.h }, { x: r.x + w, y: r.y, w: r.w - w, h: r.h }]
  }
  const h = r.h * n.ratio
  return [{ x: r.x, y: r.y, w: r.w, h }, { x: r.x, y: r.y + h, w: r.w, h: r.h - h }]
}

export function computeRects(tree: LNode | null, area: Rect, gapIn: number): Record<string, Rect> {
  const out: Record<string, Rect> = {}
  const rec = (n: LNode, r: Rect) => {
    if (n.kind === 'leaf') {
      out[n.id] = r
      return
    }
    const [a, b] = splitRect(r, n)
    rec(n.a, a)
    rec(n.b, b)
  }
  if (tree) rec(tree, area)
  // apply inner gaps
  for (const id in out) {
    const r = out[id]
    const left = r.x > area.x + 1 ? gapIn : 0
    const top = r.y > area.y + 1 ? gapIn : 0
    const right = r.x + r.w < area.x + area.w - 1 ? gapIn : 0
    const bottom = r.y + r.h < area.y + area.h - 1 ? gapIn : 0
    out[id] = { x: r.x + left, y: r.y + top, w: r.w - left - right, h: r.h - top - bottom }
  }
  return out
}

/** Find neighbour of `id` in a direction using rect centres. */
export function neighbour(rects: Record<string, Rect>, id: string, dir: 'l' | 'r' | 'u' | 'd'): string | null {
  const me = rects[id]
  if (!me) return null
  const cx = me.x + me.w / 2, cy = me.y + me.h / 2
  let best: string | null = null
  let bestD = Infinity
  for (const [oid, r] of Object.entries(rects)) {
    if (oid === id) continue
    const ox = r.x + r.w / 2, oy = r.y + r.h / 2
    const ok =
      dir === 'l' ? r.x + r.w <= me.x + 2 && oy + r.h / 2 > me.y && oy - r.h / 2 < me.y + me.h :
      dir === 'r' ? r.x >= me.x + me.w - 2 && oy + r.h / 2 > me.y && oy - r.h / 2 < me.y + me.h :
      dir === 'u' ? r.y + r.h <= me.y + 2 && ox + r.w / 2 > me.x && ox - r.w / 2 < me.x + me.w :
      r.y >= me.y + me.h - 2 && ox + r.w / 2 > me.x && ox - r.w / 2 < me.x + me.w
    if (!ok) continue
    const dist = Math.hypot(ox - cx, oy - cy)
    if (dist < bestD) { bestD = dist; best = oid }
  }
  return best
}
