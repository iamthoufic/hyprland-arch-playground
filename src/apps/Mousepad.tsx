import { useEffect, useRef, useState } from 'react'
import { useSys, vfs, confPath, type Win } from '../lib/store'
import { HOME, basename, normalize, prettyPath } from '../lib/fs'

export function Mousepad({ win, focused }: { win: Win; focused: boolean }) {
  const [path, setPath] = useState<string>(win.props.path ?? '')
  const [text, setText] = useState(() => {
    try { return win.props.path && vfs.exists(win.props.path) ? vfs.read(win.props.path) : '' } catch { return '' }
  })
  const [saved, setSaved] = useState(text)
  const [dialog, setDialog] = useState<null | { kind: 'save' | 'open'; value: string }>(null)
  const [status, setStatus] = useState('')
  const [pos, setPos] = useState({ line: 1, col: 1 })
  const [wrap, setWrap] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const ta = useRef<HTMLTextAreaElement>(null)
  const gutter = useRef<HTMLDivElement>(null)
  const dirty = text !== saved

  useEffect(() => {
    useSys.getState().setTitle(win.id, `${dirty ? '*' : ''}${path ? basename(path) : 'Untitled 1'} - Mousepad`)
  }, [dirty, path, win.id])
  useEffect(() => {
    if (focused && !dialog) ta.current?.focus({ preventScroll: true })
  }, [focused, dialog])

  const save = (target: string) => {
    try {
      vfs.write(target, text)
      setPath(target)
      setSaved(text)
      setStatus(`Saved ${prettyPath(target)}`)
      useSys.getState().markEvent('saved:' + target)
      if (target === confPath()) useSys.getState().notify('hyprland.conf saved', 'Run "hyprctl reload" in a terminal to apply your changes.', { app: 'Hyprland' })
      return true
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`)
      return false
    }
  }
  const openFile = (p: string) => {
    try {
      const t = vfs.read(p)
      setPath(p)
      setText(t)
      setSaved(t)
      setStatus(`Opened ${prettyPath(p)}`)
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`)
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (!e.ctrlKey || e.altKey) {
      if (e.key === 'Tab') {
        e.preventDefault()
        const el = e.currentTarget as HTMLTextAreaElement
        const s = el.selectionStart
        setText(text.slice(0, s) + '    ' + text.slice(el.selectionEnd))
        requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4))
      }
      return
    }
    const k = e.key.toLowerCase()
    if (k === 's') {
      e.preventDefault()
      if (path && !e.shiftKey) save(path)
      else setDialog({ kind: 'save', value: path ? prettyPath(path) : '~/Documents/untitled.txt' })
    } else if (k === 'o') {
      e.preventDefault()
      setDialog({ kind: 'open', value: '~/' })
    }
  }

  const updatePos = () => {
    const el = ta.current
    if (!el) return
    const before = el.value.slice(0, el.selectionStart)
    const lines = before.split('\n')
    setPos({ line: lines.length, col: lines[lines.length - 1].length + 1 })
  }

  const lineCount = text.split('\n').length
  return (
    <div className="mousepad" onMouseDown={() => setMenu(null)}>
      <div className="mp-menubar">
        {['File', 'Edit', 'View'].map((m) => (
          <div key={m} className="mp-menu-wrap">
            <button className={menu === m ? 'on' : ''} onMouseDown={(e) => { e.stopPropagation(); setMenu(menu === m ? null : m) }}>{m}</button>
            {menu === m && (
              <div className="ctx-menu mp-drop" onMouseDown={(e) => e.stopPropagation()}>
                {m === 'File' && (
                  <>
                    <button onClick={() => { setPath(''); setText(''); setSaved(''); setMenu(null) }}>New <kbd>Ctrl+N</kbd></button>
                    <button onClick={() => { setDialog({ kind: 'open', value: '~/' }); setMenu(null) }}>Open… <kbd>Ctrl+O</kbd></button>
                    <button onClick={() => { path ? save(path) : setDialog({ kind: 'save', value: '~/Documents/untitled.txt' }); setMenu(null) }}>Save <kbd>Ctrl+S</kbd></button>
                    <button onClick={() => { setDialog({ kind: 'save', value: path ? prettyPath(path) : '~/Documents/untitled.txt' }); setMenu(null) }}>Save As… <kbd>Ctrl+Shift+S</kbd></button>
                    <hr />
                    <button onClick={() => useSys.getState().closeWindow(win.id)}>Close Window</button>
                  </>
                )}
                {m === 'Edit' && (
                  <>
                    <button onClick={() => { document.execCommand('undo'); setMenu(null) }}>Undo <kbd>Ctrl+Z</kbd></button>
                    <button onClick={() => { document.execCommand('redo'); setMenu(null) }}>Redo <kbd>Ctrl+Y</kbd></button>
                    <hr />
                    <button onClick={() => { ta.current?.select(); setMenu(null) }}>Select All <kbd>Ctrl+A</kbd></button>
                  </>
                )}
                {m === 'View' && (
                  <button onClick={() => { setWrap(!wrap); setMenu(null) }}>{wrap ? '✓ ' : ''}Word Wrap</button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mp-tabs">
        <div className="mp-tab">{dirty ? '*' : ''}{path ? basename(path) : 'Untitled 1'}</div>
      </div>
      <div className="mp-editor">
        <div className="mp-gutter" ref={gutter}>
          {Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <textarea
          ref={ta}
          spellCheck={false}
          className={wrap ? 'wrap' : ''}
          value={text}
          onChange={(e) => { setText(e.target.value); updatePos() }}
          onKeyDown={onKey}
          onKeyUp={updatePos}
          onClick={updatePos}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop }}
        />
      </div>
      <div className="mp-status">
        <span>{status || (path ? prettyPath(path) : 'Unsaved document')}</span>
        <span>Line: {pos.line} Column: {pos.col} · Plain Text · UTF-8</span>
      </div>
      {dialog && (
        <div className="dlg-backdrop" onMouseDown={() => setDialog(null)}>
          <div className="dlg" onMouseDown={(e) => e.stopPropagation()}>
            <div className="dlg-title">{dialog.kind === 'save' ? 'Save As' : 'Open File'}</div>
            <input
              autoFocus
              value={dialog.value}
              onChange={(e) => setDialog({ ...dialog, value: e.target.value })}
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Escape') setDialog(null)
                if (e.key === 'Enter') submit()
              }}
            />
            {dialog.kind === 'open' && <OpenHint value={dialog.value} onPick={(v) => setDialog({ ...dialog, value: v })} />}
            <div className="dlg-btns">
              <button onClick={() => setDialog(null)}>Cancel</button>
              <button className="primary" onClick={submit}>{dialog.kind === 'save' ? 'Save' : 'Open'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  function submit() {
    if (!dialog) return
    const p = normalize(dialog.value.trim(), HOME)
    if (dialog.kind === 'save') { if (save(p)) setDialog(null) }
    else {
      if (vfs.isDir(p)) { setDialog({ ...dialog, value: prettyPath(p) + '/' }); return }
      openFile(p)
      setDialog(null)
    }
  }
}

function OpenHint({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  const dir = normalize(value.endsWith('/') ? value : value.slice(0, value.lastIndexOf('/') + 1) || '~', HOME)
  const n = vfs.get(dir)
  if (!n || n.type !== 'dir') return null
  return (
    <div className="open-list">
      {Object.entries(n.children).filter(([k]) => !k.startsWith('.') || value.includes('/.')).sort().map(([k, c]) => (
        <button key={k} onClick={() => onPick(prettyPath(normalize(k, dir)) + (c.type === 'dir' ? '/' : ''))}>
          {c.type === 'dir' ? '📁' : '📄'} {k}
        </button>
      ))}
      {dir === HOME && <button onClick={() => onPick('~/.config/hypr/hyprland.conf')}>⚙️ .config/hypr/hyprland.conf</button>}
    </div>
  )
}
