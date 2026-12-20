import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react'
import { Shell, BUILTIN_NAMES } from '../shell/shell'
import type { TermIO, TuiSpec } from '../shell/types'
import { parseAnsi, C } from '../lib/ansi'
import { useSys, vfs } from '../lib/store'
import { normalize, HOME } from '../lib/fs'
import { PACKAGES } from '../lib/packages'
import { columns } from '../shell/commands/coreutils'
import { MAN_PAGES } from '../shell/commands/manpages'
import { Tui } from './tui/Tui'

type Props = {
  winId?: string
  mode: 'kitty' | 'tty'
  initialCmd?: string
  prefill?: string
  focused: boolean
  onExit: () => void
  onShell?: (sh: Shell) => void
  initialCwd?: string
}

type ReadReq = { prompt: string; hidden: boolean; resolve: (v: string | null) => void }

const MAX_LINES = 1500

export function AnsiLine({ text }: { text: string }) {
  const spans = parseAnsi(text)
  return (
    <>
      {spans.map((s, i) => {
        const style: React.CSSProperties = {}
        let fg = s.fg, bg = s.bg
        if (s.inverse) { const t = fg; fg = bg ?? 'var(--term-bg-solid)'; bg = t ?? 'var(--term-fg)' }
        if (fg) style.color = fg
        if (bg) style.background = bg
        if (s.bold) style.fontWeight = 700
        if (s.dim) style.opacity = 0.6
        if (s.italic) style.fontStyle = 'italic'
        if (s.underline) style.textDecoration = 'underline'
        return Object.keys(style).length ? <span key={i} style={style}>{s.text}</span> : <span key={i}>{s.text}</span>
      })}
    </>
  )
}

export function Terminal({ winId, mode, initialCmd, focused, onExit, onShell, initialCwd, prefill }: Props) {
  const lines = useRef<string[]>([])
  const cur = useRef('')
  const [, setTick] = useState(0)
  const raf = useRef(0)
  const bump = useCallback(() => {
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      setTick((t) => t + 1)
    })
  }, [])

  const input = useRef('')
  const cursor = useRef(0)
  const histIdx = useRef<number | null>(null)
  const savedInput = useRef('')
  const lastTab = useRef(0)
  const readReq = useRef<ReadReq | null>(null)
  const [tui, setTui] = useState<{ spec: TuiSpec; resolve: () => void } | null>(null)
  const tuiKeys = useRef<((e: React.KeyboardEvent) => void) | null>(null)
  const [running, setRunning] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)
  const focusInput = () => ta.current?.focus({ preventScroll: true })
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const charW = useRef(8.4)

  const write = useCallback((s: string) => {
    if (s.includes('\x1b[H\x1b[2J')) {
      lines.current = []
      cur.current = ''
      s = s.split('\x1b[H\x1b[2J').pop() ?? ''
    }
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]
      if (ch === '\n') {
        lines.current.push(cur.current)
        cur.current = ''
      } else if (ch === '\r') {
        if (s[i + 1] !== '\n') cur.current = ''
      } else cur.current += ch
    }
    if (lines.current.length > MAX_LINES) lines.current.splice(0, lines.current.length - MAX_LINES)
    bump()
  }, [bump])

  const shellRef = useRef<Shell | null>(null)
  if (!shellRef.current) {
    const io: TermIO = {
      headless: false,
      write,
      readLine: (prompt, opts) =>
        new Promise((resolve) => {
          readReq.current = { prompt, hidden: !!opts?.hidden, resolve }
          input.current = ''
          cursor.current = 0
          bump()
        }),
      openTui: (spec) => new Promise<void>((resolve) => setTui({ spec, resolve })),
      clear: () => {
        lines.current = []
        cur.current = ''
        bump()
      },
      cols: () => {
        const w = scroller.current?.clientWidth ?? 640
        return Math.max(20, Math.floor((w - 16) / charW.current))
      },
      close: () => onExitRef.current(),
    }
    shellRef.current = new Shell(io)
    if (mode === 'tty') shellRef.current.env.TERM = 'linux'
  }
  const sh = shellRef.current
  const onExitRef = useRef(onExit)
  onExitRef.current = onExit

  const updateTitle = useCallback((cmd?: string) => {
    if (!winId) return
    useSys.getState().setTitle(winId, cmd ? cmd.slice(0, 60) : sh.title())
  }, [winId, sh])

  useEffect(() => {
    if (initialCwd && vfs.isDir(initialCwd)) sh.setCwd(initialCwd)
    onShell?.(sh)
    sh.onCwd = () => updateTitle()
    updateTitle()
    // measure character width
    const probe = document.createElement('span')
    probe.textContent = 'MMMMMMMMMM'
    probe.style.visibility = 'hidden'
    probe.style.position = 'absolute'
    probe.className = 'term-font'
    box.current?.appendChild(probe)
    charW.current = probe.getBoundingClientRect().width / 10 || 8.4
    probe.remove()
    if (initialCmd) void runLine(initialCmd, true)
    else if (prefill) setInput(prefill)
    return () => cancelAnimationFrame(raf.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // the Command Reference types an example into this terminal (not run: the user presses Enter)
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ winId: string; text: string }>).detail
      if (d.winId !== winId || running) return
      setInput(d.text)
      stick.current = true
      focusInput()
    }
    window.addEventListener('archland:prefill', on)
    return () => window.removeEventListener('archland:prefill', on)
  })

  useEffect(() => {
    if (focused && ta.current && document.activeElement !== ta.current) focusInput()
  }, [focused, tui])

  useLayoutEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  })

  async function runLine(line: string, fromInitial = false) {
    setRunning(true)
    if (line.trim()) {
      if (!fromInitial) useSys.getState().pushHistory(line)
      updateTitle(line)
    }
    await sh.run(line)
    setRunning(false)
    updateTitle()
    if (fromInitial && mode === 'kitty') {
      onExitRef.current()
      return
    }
    bump()
  }

  function submit() {
    const line = input.current
    const req = readReq.current
    if (req) {
      lines.current.push(cur.current + req.prompt + (req.hidden ? '' : line))
      cur.current = ''
      readReq.current = null
      input.current = ''
      cursor.current = 0
      req.resolve(line)
      bump()
      return
    }
    lines.current.push(cur.current + sh.promptText() + line)
    cur.current = ''
    input.current = ''
    cursor.current = 0
    histIdx.current = null
    stick.current = true
    void runLine(line)
  }

  function setInput(v: string, c = v.length) {
    input.current = v
    cursor.current = Math.max(0, Math.min(c, v.length))
    bump()
  }

  // ---------------------------------------------------------------- completion
  function complete() {
    const before = input.current.slice(0, cursor.current)
    const after = input.current.slice(cursor.current)
    const m = before.match(/(?:^|[\s|;&])([^\s|;&]*)$/)
    const word = m ? m[1] : ''
    const head = before.slice(0, before.length - word.length)
    const segment = head.split(/[|;&]+/).pop() ?? ''
    const prevWords = segment.trim().split(/\s+/).filter(Boolean)
    const isCmd = prevWords.length === 0 || (prevWords.length === 1 && prevWords[0] === 'sudo')
    let cands: string[] = []
    let isPath = false
    const first = prevWords[0] === 'sudo' ? prevWords[1] : prevWords[0]
    if (isCmd && !word.includes('/')) {
      const bins = Object.keys((vfs.get('/usr/bin') as any)?.children ?? {})
      cands = [...new Set([...BUILTIN_NAMES, ...bins, ...Object.keys(sh.aliases)])].filter((c) => c.startsWith(word)).sort()
    } else if ((first === 'pacman' || first === 'yay') && /^-S|^-R|^-Q/.test(prevWords[prevWords.indexOf(first) + 1] ?? '') && !word.startsWith('-')) {
      const op = prevWords[prevWords.indexOf(first) + 1] ?? ''
      const inst = useSys.getState().installed
      cands = PACKAGES.filter((p) => (op.startsWith('-S') ? (first === 'yay' || p.repo !== 'aur') : !!inst[p.name])).map((p) => p.name).filter((n) => n.startsWith(word)).sort()
    } else if (first === 'systemctl' && prevWords.length === (prevWords[0] === 'sudo' ? 2 : 1)) {
      cands = ['status', 'start', 'stop', 'restart', 'enable', 'disable', 'is-active', 'is-enabled', 'list-units', 'list-unit-files', 'poweroff', 'reboot', 'suspend'].filter((c) => c.startsWith(word))
    } else if (first === 'systemctl') {
      cands = Object.keys(useSys.getState().services).filter((c) => c.startsWith(word))
    } else if (first === 'hyprctl' && prevWords.length === 1) {
      cands = ['activewindow', 'activeworkspace', 'binds', 'clients', 'dispatch', 'keyword', 'monitors', 'notify', 'reload', 'version', 'workspaces'].filter((c) => c.startsWith(word))
    } else if (first === 'hyprctl' && prevWords[1] === 'dispatch' && prevWords.length === 2) {
      cands = ['exec', 'killactive', 'exit', 'togglefloating', 'fullscreen', 'togglesplit', 'workspace', 'movetoworkspace', 'movetoworkspacesilent', 'movefocus', 'movewindow', 'resizeactive'].filter((c) => c.startsWith(word))
    } else if (first === 'man' && !word.includes('/')) {
      cands = Object.keys(MAN_PAGES).filter((c) => c.startsWith(word)).sort()
    } else {
      isPath = true
      const slash = word.lastIndexOf('/')
      const dirPart = slash >= 0 ? word.slice(0, slash + 1) : ''
      const base = slash >= 0 ? word.slice(slash + 1) : word
      const dirAbs = normalize(dirPart || '.', sh.cwd)
      const node = vfs.get(dirAbs)
      if (node && node.type === 'dir') {
        const onlyDirs = first === 'cd'
        cands = Object.entries(node.children)
          .filter(([k, n]) => k.startsWith(base) && (base.startsWith('.') || !k.startsWith('.')) && (!onlyDirs || n.type === 'dir'))
          .map(([k, n]) => dirPart + k.replace(/([ '"])/g, '\\$1') + (n.type === 'dir' ? '/' : ''))
          .sort()
      }
      if (word === '~') cands = ['~/']
    }
    if (!cands.length) return
    if (cands.length === 1) {
      const c = cands[0]
      const suffix = isPath && c.endsWith('/') ? '' : ' '
      setInput(head + c + suffix + after, (head + c + suffix).length)
      return
    }
    let prefix = cands[0]
    for (const c of cands) while (!c.startsWith(prefix)) prefix = prefix.slice(0, -1)
    if (prefix.length > word.length) {
      setInput(head + prefix + after, (head + prefix).length)
      return
    }
    const now = Date.now()
    if (now - lastTab.current < 700) {
      lines.current.push(cur.current + sh.promptText() + input.current)
      cur.current = ''
      const shown = cands.map((c) => (isPath ? c.slice(c.lastIndexOf('/', c.length - 2) + 1) : c))
      write(columns(shown.slice(0, 200), sh.io.cols()))
      lastTab.current = 0
    } else lastTab.current = now
  }

  // ---------------------------------------------------------------- keys
  type KeyLike = { key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean; shiftKey: boolean }
  const tuiQueue = useRef<KeyLike[]>([])
  const drainTui = () => {
    const k = tuiQueue.current.shift()
    if (!k) return
    tuiKeys.current?.({ ...k, preventDefault() {}, stopPropagation() {}, nativeEvent: {} } as unknown as React.KeyboardEvent)
    if (tuiQueue.current.length) setTimeout(drainTui, 12)
  }
  const pushTui = (items: KeyLike[]) => {
    const idle = tuiQueue.current.length === 0
    tuiQueue.current.push(...items)
    if (idle) drainTui()
  }
  const plainKey = (key: string): KeyLike => ({ key: key === '\n' ? 'Enter' : key, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false })
  const isPrintable = (e: React.KeyboardEvent) => e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing) return
    if (tui) {
      // printable characters arrive through the hidden textarea's input event
      if (isPrintable(e)) return
      if (tuiQueue.current.length) {
        // keep order with characters still waiting in the queue
        if (!e.altKey) e.preventDefault()
        pushTui([{ key: e.key, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, shiftKey: e.shiftKey }])
      } else tuiKeys.current?.(e)
      return
    }
    const k = e.key
    const ctrl = e.ctrlKey && !e.altKey
    // copy/paste like kitty: Ctrl+Shift+C / Ctrl+Shift+V
    if (ctrl && e.shiftKey && (k === 'C' || k === 'c')) {
      const sel = window.getSelection()?.toString()
      if (sel) void navigator.clipboard?.writeText(sel)
      e.preventDefault()
      return
    }
    if (ctrl && e.shiftKey && (k === 'V' || k === 'v')) {
      e.preventDefault()
      void navigator.clipboard?.readText().then((t) => insert(t.replace(/\r?\n/g, ' ')))
      return
    }
    if (ctrl && (k === 'c' || k === 'C')) {
      e.preventDefault()
      const sel = window.getSelection()?.toString()
      if (sel && !running && !readReq.current) {
        void navigator.clipboard?.writeText(sel)
        window.getSelection()?.removeAllRanges()
        return
      }
      if (readReq.current) {
        const req = readReq.current
        lines.current.push(cur.current + req.prompt + (req.hidden ? '' : input.current) + '^C')
        cur.current = ''
        readReq.current = null
        input.current = ''
        cursor.current = 0
        sh.interrupt()
        req.resolve(null)
        bump()
        return
      }
      if (running) {
        write('^C\n')
        sh.interrupt()
        return
      }
      lines.current.push(cur.current + sh.promptText() + input.current + '^C')
      cur.current = ''
      setInput('')
      histIdx.current = null
      return
    }
    if (ctrl && (k === 'l' || k === 'L')) {
      e.preventDefault()
      lines.current = []
      cur.current = ''
      bump()
      return
    }
    if (running && !readReq.current) {
      // swallow typing while a program runs (like a busy terminal)
      if (k.length === 1 || k === 'Enter' || k === 'Backspace') e.preventDefault()
      return
    }
    if (e.altKey || e.metaKey) return
    const v = input.current
    const c = cursor.current
    if (ctrl) {
      const map: Record<string, () => void> = {
        a: () => setInput(v, 0),
        e: () => setInput(v, v.length),
        u: () => setInput(v.slice(c), 0),
        k: () => setInput(v.slice(0, c), c),
        w: () => {
          const left = v.slice(0, c).replace(/\S+\s*$/, '')
          setInput(left + v.slice(c), left.length)
        },
        d: () => {
          if (!v && !readReq.current) {
            write(sh.promptText() + '\n')
            onExitRef.current()
          }
        },
      }
      const fn = map[k.toLowerCase()]
      if (fn) {
        e.preventDefault()
        fn()
      }
      return
    }
    switch (k) {
      case 'Enter': e.preventDefault(); submit(); return
      case 'Backspace': e.preventDefault(); if (c > 0) setInput(v.slice(0, c - 1) + v.slice(c), c - 1); return
      case 'Delete': e.preventDefault(); setInput(v.slice(0, c) + v.slice(c + 1), c); return
      case 'ArrowLeft': e.preventDefault(); setInput(v, c - 1); return
      case 'ArrowRight': e.preventDefault(); setInput(v, c + 1); return
      case 'Home': e.preventDefault(); setInput(v, 0); return
      case 'End': e.preventDefault(); setInput(v, v.length); return
      case 'Tab': e.preventDefault(); if (!readReq.current) complete(); return
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault()
        if (readReq.current) return
        const h = useSys.getState().history
        if (!h.length) return
        let i = histIdx.current
        if (k === 'ArrowUp') {
          if (i === null) { savedInput.current = v; i = h.length - 1 } else i = Math.max(0, i - 1)
        } else {
          if (i === null) return
          i = i + 1
          if (i >= h.length) { histIdx.current = null; setInput(savedInput.current); return }
        }
        histIdx.current = i
        setInput(h[i])
        return
      }
      case 'PageUp': scroller.current?.scrollBy(0, -200); return
      case 'PageDown': scroller.current?.scrollBy(0, 200); return
    }
    // printable characters are delivered by onInput (works with IME / mobile keyboards too)
  }

  function onInput(e: React.FormEvent<HTMLTextAreaElement>) {
    if ((e.nativeEvent as InputEvent).isComposing) return
    const t = e.currentTarget.value
    e.currentTarget.value = ''
    if (!t) return
    if (tui) {
      // feed characters one per frame so the TUI re-renders between them
      pushTui([...t].map(plainKey))
      return
    }
    if (running && !readReq.current) return
    insert(t.replace(/\r?\n/g, ' '))
  }

  function insert(t: string) {
    const v = input.current
    const c = cursor.current
    setInput(v.slice(0, c) + t + v.slice(c), c + t.length)
    stick.current = true
  }

  function onPaste(e: React.ClipboardEvent) {
    e.preventDefault()
    if (running && !readReq.current) return
    insert(e.clipboardData.getData('text').replace(/\r?\n$/, '').replace(/\r?\n/g, ' ; '))
  }

  // ---------------------------------------------------------------- render
  const req = readReq.current
  const showPrompt = !running || !!req
  const promptStr = req ? req.prompt : sh.promptText()
  const shownInput = req?.hidden ? '' : input.current
  const cpos = req?.hidden ? 0 : cursor.current
  const promptLines = (cur.current + (showPrompt ? promptStr : '')).split('\n')
  const lastPromptLine = promptLines.pop() ?? ''

  return (
    <div
      ref={box}
      className={`term ${mode === 'tty' ? 'tty' : ''} ${focused ? 'focused' : ''}`}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onMouseUp={() => {
        if (!window.getSelection()?.toString()) focusInput()
      }}
    >
      <textarea
        ref={ta}
        className="term-input"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label="Terminal input"
        onInput={onInput}
        onCompositionEnd={(e) => onInput(e as unknown as React.FormEvent<HTMLTextAreaElement>)}
      />
      {tui ? (
        <Tui
          spec={tui.spec}
          registerKeys={(fn) => (tuiKeys.current = fn)}
          cols={() => sh.io.cols()}
          onExit={() => {
            const r = tui.resolve
            tuiKeys.current = null
            setTui(null)
            r()
            setTimeout(focusInput, 0)
          }}
        />
      ) : (
        <div
          ref={scroller}
          className="term-scroll term-font"
          onScroll={(e) => {
            const el = e.currentTarget
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 30
          }}
        >
          {lines.current.map((l, i) => (
            <div className="tline" key={i}>
              <AnsiLine text={l || ' '} />
            </div>
          ))}
          {promptLines.map((l, i) => (
            <div className="tline" key={'p' + i}>
              <AnsiLine text={l || ' '} />
            </div>
          ))}
          <div className="tline">
            <AnsiLine text={lastPromptLine} />
            {showPrompt && (
              <>
                <span>{shownInput.slice(0, cpos)}</span>
                <span className={`tcursor ${focused ? 'blink' : 'hollow'}`}>{shownInput[cpos] ?? ' '}</span>
                <span>{shownInput.slice(cpos + 1)}</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export { C, HOME }
