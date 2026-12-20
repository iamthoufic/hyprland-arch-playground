// Bash-like tokenizer/parser: quotes, $VARS, $(subst), ~, globs, pipes,
// redirects, &&, ||, ; and & (background).

export type Part =
  | { t: 's'; v: string; q: boolean } // literal text, q = quoted
  | { t: 'var'; name: string; q: boolean }
  | { t: 'sub'; cmd: string; q: boolean }
export type Word = Part[]

export type Redirect = { op: '>' | '>>' | '<' | '2>' | '2>>' | '&>' | '2>&1'; target: Word | null }
export type SimpleCmd = { words: Word[]; redirects: Redirect[]; assigns: [string, Word][] }
export type Pipeline = { cmds: SimpleCmd[]; negate: boolean }
export type AndOr = { first: Pipeline; rest: { op: '&&' | '||'; p: Pipeline }[]; background: boolean }

export class ParseError extends Error {}

type Tok = { k: 'word'; w: Word; raw: string } | { k: 'op'; v: string }

const OPS = ['&&', '||', '>>', '2>>', '2>&1', '&>', '2>', ';', '|', '&', '>', '<']

export function tokenize(src: string): Tok[] {
  const toks: Tok[] = []
  let i = 0
  const n = src.length
  while (i < n) {
    const c = src[i]
    if (c === ' ' || c === '\t' || c === '\n') { i++; continue }
    if (c === '#' ) break // comment
    // operators (note 2> only when '2' starts a token)
    const op = OPS.find((o) => src.startsWith(o, i))
    if (op && (op[0] !== '2' || true)) {
      toks.push({ k: 'op', v: op })
      i += op.length
      continue
    }
    // word
    const parts: Part[] = []
    let raw = ''
    let lit = ''
    const flush = (q: boolean) => {
      if (lit) parts.push({ t: 's', v: lit, q })
      lit = ''
    }
    const readVar = (q: boolean) => {
      // at '$'
      if (src[i + 1] === '(') {
        let depth = 1
        let j = i + 2
        while (j < n && depth) {
          if (src[j] === '(') depth++
          else if (src[j] === ')') depth--
          j++
        }
        if (depth) throw new ParseError("unexpected EOF while looking for matching `)'")
        flush(q)
        parts.push({ t: 'sub', cmd: src.slice(i + 2, j - 1), q })
        raw += src.slice(i, j)
        i = j
        return
      }
      if (src[i + 1] === '{') {
        const j = src.indexOf('}', i)
        if (j < 0) throw new ParseError('bad substitution')
        flush(q)
        parts.push({ t: 'var', name: src.slice(i + 2, j), q })
        raw += src.slice(i, j + 1)
        i = j + 1
        return
      }
      const m = src.slice(i + 1).match(/^([A-Za-z_][A-Za-z0-9_]*|[?$#0-9])/)
      if (!m) {
        lit += '$'
        raw += '$'
        i++
        return
      }
      flush(q)
      parts.push({ t: 'var', name: m[1], q })
      raw += '$' + m[1]
      i += 1 + m[1].length
    }
    while (i < n) {
      const ch = src[i]
      if (ch === ' ' || ch === '\t' || ch === '\n') break
      if (OPS.some((o) => src.startsWith(o, i)) && !(ch === '2' && lit.length)) {
        // a '2>' in the middle of a word is just text
        if (ch === '2' && !(lit === '' && parts.length === 0)) { lit += ch; raw += ch; i++; continue }
        break
      }
      if (ch === '\\') {
        lit += src[i + 1] ?? ''
        raw += src.slice(i, i + 2)
        i += 2
        continue
      }
      if (ch === "'") {
        const j = src.indexOf("'", i + 1)
        if (j < 0) throw new ParseError("unexpected EOF while looking for matching `''")
        flush(false)
        parts.push({ t: 's', v: src.slice(i + 1, j), q: true })
        raw += src.slice(i, j + 1)
        i = j + 1
        continue
      }
      if (ch === '"') {
        flush(false)
        raw += '"'
        i++
        while (i < n && src[i] !== '"') {
          if (src[i] === '\\' && '"$\\`'.includes(src[i + 1])) {
            lit += src[i + 1]
            raw += src.slice(i, i + 2)
            i += 2
          } else if (src[i] === '$') readVar(true)
          else {
            lit += src[i]
            raw += src[i]
            i++
          }
        }
        if (i >= n) throw new ParseError('unexpected EOF while looking for matching `"\'')
        flush(true)
        // keep empty "" as an empty word part
        if (!parts.length) parts.push({ t: 's', v: '', q: true })
        raw += '"'
        i++
        continue
      }
      if (ch === '$') {
        readVar(false)
        continue
      }
      lit += ch
      raw += ch
      i++
    }
    flush(false)
    toks.push({ k: 'word', w: parts, raw })
  }
  return toks
}

export function parse(src: string): AndOr[] {
  const toks = tokenize(src)
  const lists: AndOr[] = []
  let i = 0
  const peek = () => toks[i]
  const parseCmd = (): SimpleCmd => {
    const cmd: SimpleCmd = { words: [], redirects: [], assigns: [] }
    while (i < toks.length) {
      const t = toks[i]
      if (t.k === 'op') {
        if (['>', '>>', '<', '2>', '2>>', '&>'].includes(t.v)) {
          i++
          const target = toks[i]
          if (!target || target.k !== 'word') throw new ParseError(`syntax error near unexpected token \`newline'`)
          cmd.redirects.push({ op: t.v as Redirect['op'], target: target.w })
          i++
          continue
        }
        if (t.v === '2>&1') {
          cmd.redirects.push({ op: '2>&1', target: null })
          i++
          continue
        }
        break
      }
      // assignment prefix VAR=value
      const m = t.raw.match(/^([A-Za-z_][A-Za-z0-9_]*)=/)
      if (m && cmd.words.length === 0) {
        const first = t.w[0]
        const rest: Word = first && first.t === 's' ? [{ ...first, v: first.v.slice(m[0].length) }, ...t.w.slice(1)] : t.w.slice(1)
        cmd.assigns.push([m[1], rest])
        i++
        continue
      }
      cmd.words.push(t.w)
      i++
    }
    return cmd
  }
  const parsePipeline = (): Pipeline => {
    let negate = false
    const t0 = peek()
    if (t0 && t0.k === 'word' && t0.raw === '!') {
      negate = true
      i++
    }
    const cmds = [parseCmd()]
    while (peek()?.k === 'op' && (peek() as any).v === '|') {
      i++
      const c = parseCmd()
      if (!c.words.length && !c.assigns.length) throw new ParseError("syntax error near unexpected token `|'")
      cmds.push(c)
    }
    if (!cmds[0].words.length && !cmds[0].assigns.length && !cmds[0].redirects.length) {
      const t = peek()
      throw new ParseError(`syntax error near unexpected token \`${t && t.k === 'op' ? t.v : 'newline'}'`)
    }
    return { cmds, negate }
  }
  while (i < toks.length) {
    const first = parsePipeline()
    const ao: AndOr = { first, rest: [], background: false }
    while (peek()?.k === 'op' && ['&&', '||'].includes((peek() as any).v)) {
      const op = (peek() as any).v
      i++
      ao.rest.push({ op, p: parsePipeline() })
    }
    const t = peek()
    if (t && t.k === 'op') {
      if (t.v === ';') i++
      else if (t.v === '&') {
        ao.background = true
        i++
      } else throw new ParseError(`syntax error near unexpected token \`${t.v}'`)
    }
    lists.push(ao)
  }
  return lists
}
