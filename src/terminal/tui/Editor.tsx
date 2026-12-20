import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { vfs, useSys, confPath } from '../../lib/store'
import { basename, normalize, prettyPath } from '../../lib/fs'
import type { TuiProps } from './Tui'

type Prompt = { label: string; value: string; onDone: (v: string | null) => void } | null

/** nano (and a minimal modal vim) running inside the terminal. */
export function Editor({ registerKeys, onExit, path: initialPath, root, vim }: TuiProps & { path: string; root: boolean; vim: boolean }) {
  const [path, setPath] = useState(initialPath)
  // Editor buffer lives in a ref so bursts of keys never see stale state.
  const S = useRef<{ lines: string[]; row: number; col: number } | null>(null)
  if (!S.current) {
    let init = ['']
    try {
      if (initialPath && vfs.exists(initialPath)) init = vfs.read(initialPath).replace(/\n$/, '').split('\n')
    } catch { /* new file */ }
    S.current = { lines: init, row: 0, col: 0 }
  }
  const [, rerender] = useState(0)
  const { lines, row, col } = S.current
  const setLines = (v: string[]) => { S.current!.lines = v; rerender((x) => x + 1) }
  const setRow = (v: number) => { S.current!.row = v; rerender((x) => x + 1) }
  const setCol = (v: number) => { S.current!.col = v; rerender((x) => x + 1) }
  const [isNew] = useState(() => !initialPath || !vfs.exists(initialPath))
  const [top, setTop] = useState(0)
  const [modified, setModified] = useState(false)
  const [status, setStatus] = useState(() => (isNew ? (initialPath ? '[ New File ]' : '') : `[ Read ${vfsLines(initialPath)} lines ]`))
  const [prompt, setPrompt] = useState<Prompt>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const [cutBuf, setCutBuf] = useState<string[]>([])
  const [showHelp, setShowHelp] = useState(false)
  const [vmode, setVmode] = useState<'normal' | 'insert' | 'command'>('normal')
  const [vcmd, setVcmd] = useState('')
  const pendingD = useRef(false)
  const area = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState(20)

  function vfsLines(p: string) {
    try { return vfs.read(p).replace(/\n$/, '').split('\n').length } catch { return 0 }
  }

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const ro = new ResizeObserver(() => setRows(Math.max(3, Math.floor(el.clientHeight / 19))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (row < top) setTop(row)
    else if (row >= top + rows) setTop(row - rows + 1)
  }, [row, rows, top])

  function save(target: string): boolean {
    const { lines } = S.current!
    const p = normalize(target, '/')
    try {
      vfs.write(p, lines.join('\n') + '\n', { root })
      setModified(false)
      setPath(p)
      setStatus(`[ Wrote ${lines.length} line${lines.length === 1 ? '' : 's'} ]`)
      useSys.getState().markEvent('saved:' + p)
      if (p === confPath()) useSys.getState().notify('hyprland.conf saved', 'Run "hyprctl reload" to apply it.', { app: 'Hyprland' })
      return true
    } catch (e) {
      setStatus(`[ Error writing ${prettyPath(p)}: ${(e as Error).message.includes('Permission') ? 'Permission denied' : 'No such file or directory'} ]`)
      return false
    }
  }

  const edit = (fn: (ls: string[]) => [string[], number, number]) => {
    const { lines, row, col } = S.current!
    const [nl, r, c] = fn([...lines])
    setLines(nl)
    setRow(r)
    setCol(c)
    setModified(true)
  }

  function insertText(t: string) {
    const { lines, row, col } = S.current!
    edit((ls) => {
      const l = ls[row]
      ls[row] = l.slice(0, col) + t + l.slice(col)
      return [ls, row, col + t.length]
    })
  }
  function newline() {
    const { lines, row, col } = S.current!
    edit((ls) => {
      const l = ls[row]
      ls.splice(row, 1, l.slice(0, col), l.slice(col))
      return [ls, row + 1, 0]
    })
  }
  function backspace() {
    const { lines, row, col } = S.current!
    if (col > 0) edit((ls) => { ls[row] = ls[row].slice(0, col - 1) + ls[row].slice(col); return [ls, row, col - 1] })
    else if (row > 0) edit((ls) => { const pc = ls[row - 1].length; ls[row - 1] += ls[row]; ls.splice(row, 1); return [ls, row - 1, pc] })
  }
  function del() {
    const { lines, row, col } = S.current!
    if (col < lines[row].length) edit((ls) => { ls[row] = ls[row].slice(0, col) + ls[row].slice(col + 1); return [ls, row, col] })
    else if (row < lines.length - 1) edit((ls) => { ls[row] += ls[row + 1]; ls.splice(row + 1, 1); return [ls, row, col] })
  }
  function move(dr: number, dc: number) {
    const { lines, row, col } = S.current!
    if (dc) {
      let r = row, c = col + dc
      if (c < 0 && r > 0) { r--; c = lines[r].length } else if (c > lines[r].length && r < lines.length - 1) { r++; c = 0 }
      setRow(r)
      setCol(Math.max(0, Math.min(c, lines[r].length)))
    }
    if (dr) {
      const r = Math.max(0, Math.min(lines.length - 1, row + dr))
      setRow(r)
      setCol(Math.min(col, lines[r].length))
    }
  }
  function search(q: string) {
    const { lines, row, col } = S.current!
    if (!q) return
    for (let i = 1; i <= lines.length; i++) {
      const r = (row + i) % lines.length
      const startCol = i === lines.length ? col + 1 : 0
      const idx = lines[r].indexOf(q, r === row && i !== lines.length ? 0 : startCol)
      if (idx >= 0 && !(r === row && idx === col)) { setRow(r); setCol(idx); setStatus(''); return }
    }
    setStatus(`[ "${q}" not found ]`)
  }

  function writeOut(then?: () => void) {
    setPrompt({
      label: 'File Name to Write',
      value: path ? prettyPath(path) : '',
      onDone: (v) => {
        setPrompt(null)
        if (v === null) { setStatus('[ Cancelled ]'); return }
        const target = normalize(v.trim(), '/home/arch')
        if (!v.trim()) { setStatus('[ Cancelled ]'); return }
        if (save(target) && then) then()
      },
    })
  }

  const keys = (e: React.KeyboardEvent) => {
    const k = e.key
    const ctrl = e.ctrlKey && !e.altKey
    if (e.altKey || e.metaKey) return
    e.preventDefault()
    if (showHelp) { setShowHelp(false); return }
    // inline prompt (filename/search)
    if (prompt) {
      if (k === 'Enter') prompt.onDone(prompt.value)
      else if (k === 'Escape' || (ctrl && k.toLowerCase() === 'c')) prompt.onDone(null)
      else if (k === 'Backspace') setPrompt({ ...prompt, value: prompt.value.slice(0, -1) })
      else if (k.length === 1 && !ctrl) setPrompt({ ...prompt, value: prompt.value + k })
      return
    }
    if (confirmExit) {
      if (k.toLowerCase() === 'y') { setConfirmExit(false); if (path) { if (save(path)) onExit() } else writeOut(onExit) }
      else if (k.toLowerCase() === 'n') onExit()
      else if (ctrl && k.toLowerCase() === 'c') { setConfirmExit(false); setStatus('[ Cancelled ]') }
      return
    }
    // navigation shared by both
    const nav: Record<string, () => void> = {
      ArrowUp: () => move(-1, 0), ArrowDown: () => move(1, 0), ArrowLeft: () => move(0, -1), ArrowRight: () => move(0, 1),
      Home: () => setCol(0), End: () => setCol(lines[row].length), PageUp: () => move(-rows, 0), PageDown: () => move(rows, 0),
    }
    if (vim) return vimKeys(e, nav)
    if (nav[k]) { nav[k](); return }
    if (ctrl) {
      switch (k.toLowerCase()) {
        case 'x':
          if (modified) setConfirmExit(true)
          else onExit()
          return
        case 'o': writeOut(); return
        case 's': if (path) save(path); else writeOut(); return
        case 'k': {
          const cut = lines[row]
          setCutBuf([cut])
          edit((ls) => { if (ls.length === 1) ls[0] = ''; else ls.splice(row, 1); const r = Math.min(row, ls.length - 1); return [ls, r, 0] })
          return
        }
        case 'u':
          if (cutBuf.length) edit((ls) => { ls.splice(row, 0, ...cutBuf); return [ls, row + cutBuf.length, 0] })
          return
        case 'f':
        case 'w':
          setPrompt({ label: 'Search', value: '', onDone: (v) => { setPrompt(null); if (v) search(v) } })
          return
        case 'g': setShowHelp(true); return
        case 'c': {
          const total = lines.join('\n').length
          setStatus(`[ line ${row + 1}/${lines.length} (${Math.round(((row + 1) / lines.length) * 100)}%), col ${col + 1}/${lines[row].length + 1} (${Math.round(((col + 1) / (lines[row].length + 1)) * 100)}%), char ${total} ]`)
          return
        }
        case 'a': setCol(0); return
        case 'e': setCol(lines[row].length); return
      }
      return
    }
    if (k === 'Enter') newline()
    else if (k === 'Backspace') backspace()
    else if (k === 'Delete') del()
    else if (k === 'Tab') insertText('    ')
    else if (k.length === 1) insertText(k)
  }

  function vimKeys(e: React.KeyboardEvent, nav: Record<string, () => void>) {
    const k = e.key
    if (vmode === 'insert') {
      if (k === 'Escape' || (e.ctrlKey && k === '[')) { setVmode('normal'); move(0, -1); return }
      if (nav[k]) { nav[k](); return }
      if (k === 'Enter') newline()
      else if (k === 'Backspace') backspace()
      else if (k === 'Delete') del()
      else if (k === 'Tab') insertText('    ')
      else if (k.length === 1 && !e.ctrlKey) insertText(k)
      return
    }
    if (vmode === 'command') {
      if (k === 'Escape') { setVmode('normal'); setVcmd(''); return }
      if (k === 'Backspace') { if (!vcmd) setVmode('normal'); setVcmd(vcmd.slice(0, -1)); return }
      if (k === 'Enter') {
        const c = vcmd.trim()
        setVmode('normal')
        setVcmd('')
        const [cmd, arg] = c.split(/\s+/)
        if (cmd === 'q') { if (modified) setStatus('E37: No write since last change (add ! to override)'); else onExit(); return }
        if (cmd === 'q!') { onExit(); return }
        if (cmd === 'w' || cmd === 'wq' || cmd === 'x') {
          const target = arg ? normalize(arg, '/home/arch') : path
          if (!target) { setStatus('E32: No file name'); return }
          if (save(target) && cmd !== 'w') onExit()
          return
        }
        if (/^\d+$/.test(cmd)) { const r = Math.min(lines.length - 1, Number(cmd) - 1); setRow(r); setCol(0); return }
        setStatus(`E492: Not an editor command: ${c}`)
        return
      }
      if (k.length === 1) setVcmd(vcmd + k)
      return
    }
    // normal mode
    if (nav[k]) { nav[k](); return }
    const wasD = pendingD.current
    pendingD.current = false
    switch (k) {
      case 'h': move(0, -1); return
      case 'l': move(0, 1); return
      case 'j': move(1, 0); return
      case 'k': move(-1, 0); return
      case '0': setCol(0); return
      case '$': setCol(Math.max(0, lines[row].length - 1)); return
      case 'g': setRow(0); setCol(0); return
      case 'G': setRow(lines.length - 1); setCol(0); return
      case 'i': setVmode('insert'); setStatus(''); return
      case 'a': setVmode('insert'); setCol(Math.min(col + 1, lines[row].length)); setStatus(''); return
      case 'A': setVmode('insert'); setCol(lines[row].length); return
      case 'o': edit((ls) => { ls.splice(row + 1, 0, ''); return [ls, row + 1, 0] }); setVmode('insert'); return
      case 'O': edit((ls) => { ls.splice(row, 0, ''); return [ls, row, 0] }); setVmode('insert'); return
      case 'x': del(); return
      case 'd':
        if (wasD) {
          setCutBuf([lines[row]])
          edit((ls) => { if (ls.length === 1) ls[0] = ''; else ls.splice(row, 1); return [ls, Math.min(row, ls.length - 1), 0] })
        } else pendingD.current = true
        return
      case 'p': if (cutBuf.length) edit((ls) => { ls.splice(row + 1, 0, ...cutBuf); return [ls, row + 1, 0] }); return
      case ':': setVmode('command'); setVcmd(''); return
      case 'Z': if (wasD) return; pendingD.current = false; if (path) { if (save(path)) onExit() } else setStatus('E32: No file name'); return
      case 'Escape': return
    }
  }

  registerKeys(keys)

  const fname = path ? basename(path) : 'New Buffer'
  const shortcuts: [string, string][] = [
    ['^G', 'Help'], ['^O', 'Write Out'], ['^F', 'Where Is'], ['^K', 'Cut'], ['^C', 'Location'],
    ['^X', 'Exit'], ['^S', 'Save'], ['^A', 'Line Start'], ['^U', 'Paste'], ['^E', 'Line End'],
  ]

  if (showHelp) {
    return (
      <div className="tui nano term-font">
        <div className="nano-head"><span>GNU nano 8.2</span><span>Main nano help text</span><span /></div>
        <div className="nano-help">
          {`The nano editor is designed to emulate the functionality and ease-of-use of the
UW Pico text editor. The notation for shortcuts is: Control-key sequences are
notated with a '^' and can be entered by holding Ctrl.

 ^G   Display this help text          ^X   Close the buffer / exit nano
 ^O   Write the buffer to disk        ^S   Save the file without prompting
 ^F   Search forward for a string     ^K   Cut the current line
 ^U   Paste the cut line              ^C   Report cursor position
 ^A   Go to beginning of line         ^E   Go to end of line
 Arrows / PgUp / PgDn  move around

(In the browser Ctrl+W closes the tab, so search is on ^F, like in nano 8.)

Press any key to return to the editor.`}
        </div>
      </div>
    )
  }

  const visible = lines.slice(top, top + rows)
  return (
    <div className={`tui nano term-font ${vim ? 'vim' : ''}`}>
      {!vim && (
        <div className="nano-head">
          <span>  GNU nano 8.2</span>
          <span>{path ? prettyPath(path) : 'New Buffer'}</span>
          <span>{modified ? 'Modified  ' : ''}</span>
        </div>
      )}
      <div className="nano-body" ref={area}>
        {visible.map((l, i) => {
          const r = top + i
          return (
            <div className="tline" key={r}>
              {vim && <span className="vim-num">{String(r + 1).padStart(3)} </span>}
              {r === row ? (
                <>
                  {l.slice(0, col)}
                  <span className="tcursor blink">{l[col] ?? ' '}</span>
                  {l.slice(col + 1)}
                </>
              ) : (l || ' ')}
            </div>
          )
        })}
        {vim && Array.from({ length: Math.max(0, rows - visible.length) }).map((_, i) => <div className="tline vim-tilde" key={'t' + i}>~</div>)}
      </div>
      {vim ? (
        <div className="vim-status">
          <span>
            {vmode === 'command' ? ':' + vcmd : vmode === 'insert' ? '-- INSERT --' : status || `"${fname}"${isNew ? ' [New]' : ''}${modified ? ' [+]' : ''}`}
          </span>
          <span>{row + 1},{col + 1}{'      '}{lines.length ? Math.round(((row + 1) / lines.length) * 100) : 0}%</span>
        </div>
      ) : (
        <>
          <div className="nano-status">
            {prompt ? (
              <span className="nano-prompt">{prompt.label}: {prompt.value}<span className="tcursor blink"> </span></span>
            ) : confirmExit ? (
              <span className="nano-prompt">Save modified buffer?  (Y)es  (N)o  ^C Cancel</span>
            ) : status ? (
              <span className="nano-msg">{status}</span>
            ) : null}
          </div>
          <div className="nano-keys">
            {shortcuts.map(([a, b]) => (
              <span key={a}><b>{a}</b> {b}</span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
