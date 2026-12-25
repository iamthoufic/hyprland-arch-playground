import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUp, Home, Folder, FileText, FileImage, FileCode, File as FileIcon, Trash2, HardDrive, Download, Music, Video, Image, Monitor, LayoutGrid, List, Eye, Terminal } from 'lucide-react'
import { useSys, vfs, type Win } from '../lib/store'
import { HOME, normalize, basename, dirname, modeString, nodeSize, prettyPath, type Node } from '../lib/fs'
import { human, lsDate } from '../shell/commands/coreutils'

const TRASH = HOME + '/.local/share/Trash/files'

const PLACES = [
  { name: 'Home', path: HOME, icon: Home },
  { name: 'Desktop', path: HOME + '/Desktop', icon: Monitor },
  { name: 'Documents', path: HOME + '/Documents', icon: FileText },
  { name: 'Downloads', path: HOME + '/Downloads', icon: Download },
  { name: 'Music', path: HOME + '/Music', icon: Music },
  { name: 'Pictures', path: HOME + '/Pictures', icon: Image },
  { name: 'Videos', path: HOME + '/Videos', icon: Video },
  { name: 'Trash', path: TRASH, icon: Trash2 },
  { name: 'File System', path: '/', icon: HardDrive },
]

function iconFor(name: string, n: Node) {
  if (n.type === 'dir') return <Folder size={36} color="var(--yellow)" fill="color-mix(in srgb, var(--yellow) 20%, transparent)" strokeWidth={1.5} />
  if (/\.(png|jpe?g|gif|svg|webp)$/i.test(name)) return <FileImage size={36} color="var(--pink)" strokeWidth={1.5} />
  if (/\.(sh|conf|jsonc?|css|js|ts|py)$/i.test(name) || name.startsWith('.')) return <FileCode size={36} color="var(--teal)" strokeWidth={1.5} />
  if (/\.(txt|md)$/i.test(name)) return <FileText size={36} color="var(--blue)" strokeWidth={1.5} />
  return <FileIcon size={36} color="var(--subtext)" strokeWidth={1.5} />
}

type Menu = { x: number; y: number; target: string | null } | null
type Dialog = { kind: 'newfile' | 'newfolder' | 'rename'; value: string; target?: string } | { kind: 'delete'; target: string } | { kind: 'props'; target: string } | null

export function Files({ win, focused }: { win: Win; focused: boolean }) {
  useSys((s) => s.fsVersion)
  const [path, setPath] = useState<string>(win.props.path && vfs.isDir(win.props.path) ? win.props.path : HOME)
  const [back, setBack] = useState<string[]>([])
  const [fwd, setFwd] = useState<string[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [menu, setMenu] = useState<Menu>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [clip, setClip] = useState<{ path: string; cut: boolean } | null>(null)
  const [error, setError] = useState('')
  const [editPath, setEditPath] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)

  const s = useSys.getState()
  const node = vfs.get(path)
  useEffect(() => {
    if (!node || node.type !== 'dir') setPath(HOME)
  }, [node])
  useEffect(() => {
    useSys.getState().setTitle(win.id, `${path === HOME ? 'arch' : basename(path)} - Thunar`)
  }, [path, win.id])
  useEffect(() => {
    if (focused && !dialog) root.current?.focus({ preventScroll: true })
  }, [focused, dialog])

  const go = (p: string) => {
    if (p === path) return
    if (p === '/root') { setError('The folder contents could not be displayed: Permission denied'); return }
    setBack([...back, path])
    setFwd([])
    setPath(p)
    setSel(null)
    setError('')
    useSys.getState().markEvent('thunar-nav')
  }
  const entries = node && node.type === 'dir'
    ? Object.entries(node.children).filter(([k]) => hidden || !k.startsWith('.')).sort((a, b) => (a[1].type === b[1].type ? a[0].localeCompare(b[0]) : a[1].type === 'dir' ? -1 : 1))
    : []

  const open = (name: string) => {
    const p = normalize(name, path)
    const n = vfs.get(p)
    if (!n) return
    if (n.type === 'dir') go(p)
    else s.openApp('mousepad', { path: p })
  }

  const act = (fn: () => void) => {
    try {
      fn()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const doDelete = (target: string) => {
    act(() => {
      const p = normalize(target, path)
      if (path === TRASH || p.startsWith(TRASH)) vfs.remove(p, { recursive: true })
      else {
        let dest = normalize(basename(p), TRASH)
        let i = 1
        while (vfs.exists(dest)) dest = normalize(`${basename(p)}.${i++}`, TRASH)
        vfs.move(p, dest)
        useSys.getState().markEvent('trashed')
      }
    })
    setSel(null)
  }

  const paste = () => {
    if (!clip) return
    act(() => {
      if (clip.cut) vfs.move(clip.path, path)
      else {
        let dest = normalize(basename(clip.path), path)
        if (vfs.exists(dest)) dest = normalize(basename(clip.path).replace(/(\.[^.]+)?$/, ' (copy)$1'), path)
        vfs.copy(clip.path, dest, { recursive: true })
      }
    })
    if (clip.cut) setClip(null)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (dialog || editPath !== null) return
    if (e.ctrlKey && e.key.toLowerCase() === 'h') { e.preventDefault(); setHidden((h) => !h) }
    else if (e.ctrlKey && e.key.toLowerCase() === 'c' && sel) { e.preventDefault(); setClip({ path: normalize(sel, path), cut: false }) }
    else if (e.ctrlKey && e.key.toLowerCase() === 'x' && sel) { e.preventDefault(); setClip({ path: normalize(sel, path), cut: true }) }
    else if (e.ctrlKey && e.key.toLowerCase() === 'v') { e.preventDefault(); paste() }
    else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); setEditPath(path) }
    else if (e.key === 'Delete' && sel) setDialog({ kind: 'delete', target: sel })
    else if (e.key === 'F2' && sel) setDialog({ kind: 'rename', value: sel, target: sel })
    else if (e.key === 'Enter' && sel) open(sel)
    else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowUp')) go(dirname(path))
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (e.altKey) return
      e.preventDefault()
      const i = entries.findIndex(([k]) => k === sel)
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
      const ni = Math.max(0, Math.min(entries.length - 1, i + step))
      if (entries[ni]) setSel(entries[ni][0])
    }
  }

  const submitDialog = () => {
    if (!dialog || dialog.kind === 'props') { setDialog(null); return }
    if (dialog.kind === 'delete') doDelete(dialog.target)
    else {
      const v = dialog.value.trim()
      if (!v || v.includes('/')) { setError('Invalid name'); setDialog(null); return }
      act(() => {
        if (dialog.kind === 'newfile') vfs.write(normalize(v, path), '')
        if (dialog.kind === 'newfolder') vfs.mkdir(normalize(v, path))
        if (dialog.kind === 'rename' && dialog.target && v !== dialog.target) vfs.move(normalize(dialog.target, path), normalize(v, path))
      })
      setSel(v)
      useSys.getState().markEvent('thunar-' + dialog.kind)
    }
    setDialog(null)
  }

  const crumbs = path === '/' ? [''] : path.split('/')
  const selNode = sel ? vfs.get(normalize(sel, path)) : null
  const itemsCount = entries.length

  return (
    <div className="thunar" ref={root} tabIndex={0} onKeyDown={onKey} onMouseDown={() => setMenu(null)}>
      <div className="th-toolbar">
        <button disabled={!back.length} onClick={() => { const b = back[back.length - 1]; setBack(back.slice(0, -1)); setFwd([path, ...fwd]); setPath(b) }} title="Back"><ArrowLeft size={16} /></button>
        <button disabled={!fwd.length} onClick={() => { const f = fwd[0]; setFwd(fwd.slice(1)); setBack([...back, path]); setPath(f) }} title="Forward"><ArrowRight size={16} /></button>
        <button disabled={path === '/'} onClick={() => go(dirname(path))} title="Parent folder"><ArrowUp size={16} /></button>
        <button onClick={() => go(HOME)} title="Home"><Home size={16} /></button>
        {editPath !== null ? (
          <input
            className="th-pathinput"
            autoFocus
            value={editPath}
            onChange={(e) => setEditPath(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') {
                const p = normalize(editPath, path)
                if (vfs.isDir(p)) go(p)
                else setError(`The folder "${editPath}" does not exist`)
                setEditPath(null)
              } else if (e.key === 'Escape') setEditPath(null)
            }}
            onBlur={() => setEditPath(null)}
          />
        ) : (
          <div className="th-crumbs" onDoubleClick={() => setEditPath(path)} title="Double-click (or Ctrl+L) to type a path">
            {crumbs.map((c, i) => {
              const p = i === 0 ? '/' : crumbs.slice(0, i + 1).join('/')
              return (
                <button key={i} className={p === path || (i === crumbs.length - 1) ? 'cur' : ''} onClick={() => go(p)}>
                  {i === 0 ? <HardDrive size={13} /> : c}
                </button>
              )
            })}
          </div>
        )}
        <button className={hidden ? 'on' : ''} onClick={() => setHidden((h) => !h)} title="Show hidden files (Ctrl+H)"><Eye size={16} /></button>
        <button onClick={() => setView(view === 'grid' ? 'list' : 'grid')} title="Toggle view">{view === 'grid' ? <List size={16} /> : <LayoutGrid size={16} />}</button>
      </div>
      <div className="th-main">
        <div className="th-side">
          <div className="th-side-h">Places</div>
          {PLACES.map((p) => (
            <button key={p.path} className={path === p.path ? 'on' : ''} onClick={() => go(p.path)}>
              <p.icon size={15} /> {p.name}
            </button>
          ))}
        </div>
        <div
          className={`th-files ${view}`}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setSel(null); setMenu({ x: e.clientX, y: e.clientY, target: null }) }}
          onClick={() => setSel(null)}
        >
          {error && <div className="th-error">{error}</div>}
          {view === 'list' && (
            <div className="th-row th-head"><span>Name</span><span>Size</span><span>Permissions</span><span>Modified</span></div>
          )}
          {entries.map(([name, n]) => (
            <div
              key={name}
              className={`${view === 'grid' ? 'th-item' : 'th-row'} ${sel === name ? 'sel' : ''} ${clip?.cut && clip.path === normalize(name, path) ? 'cut' : ''} ${name.startsWith('.') ? 'hidden-file' : ''}`}
              onClick={(e) => { e.stopPropagation(); setSel(name) }}
              onDoubleClick={() => open(name)}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setSel(name); setMenu({ x: e.clientX, y: e.clientY, target: name }) }}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', normalize(name, path))}
              onDragOver={(e) => n.type === 'dir' && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const src = e.dataTransfer.getData('text/plain')
                if (src && n.type === 'dir' && src !== normalize(name, path)) act(() => vfs.move(src, normalize(name, path)))
              }}
            >
              {view === 'grid' ? (
                <>
                  {iconFor(name, n)}
                  <span className="th-name">{name}</span>
                </>
              ) : (
                <>
                  <span className="th-lname">{n.type === 'dir' ? <Folder size={15} color="var(--yellow)" /> : <FileText size={15} color="var(--blue)" />} {name}</span>
                  <span>{n.type === 'dir' ? `${Object.keys(n.children).length} items` : human(nodeSize(n)) + 'B'}</span>
                  <span className="mono">{modeString(n)}</span>
                  <span>{lsDate(n.mtime)}</span>
                </>
              )}
            </div>
          ))}
          {!entries.length && <div className="th-empty">{path === TRASH ? 'Trash is empty' : 'This folder is empty'}</div>}
        </div>
      </div>
      <div className="th-status">
        {sel && selNode ? `"${sel}" ${selNode.type === 'dir' ? 'folder' : human(nodeSize(selNode)) + 'B'} · ${modeString(selNode)} · owner ${selNode.owner}` : `${itemsCount} item${itemsCount === 1 ? '' : 's'}${hidden ? ' (showing hidden)' : ''} · ${prettyPath(path)}`}
        {clip && <span className="th-clip"> · clipboard: {basename(clip.path)} ({clip.cut ? 'cut' : 'copy'})</span>}
      </div>

      {menu && (
        <div className="ctx-menu" style={{ left: menu.x, top: menu.y }} onMouseDown={(e) => e.stopPropagation()}>
          {menu.target ? (
            <>
              <button onClick={() => { open(menu.target!); setMenu(null) }}>Open</button>
              {vfs.get(normalize(menu.target, path))?.type === 'file' && <button onClick={() => { s.openApp('mousepad', { path: normalize(menu.target!, path) }); setMenu(null) }}>Open With Mousepad</button>}
              <hr />
              <button onClick={() => { setClip({ path: normalize(menu.target!, path), cut: true }); setMenu(null) }}>Cut <kbd>Ctrl+X</kbd></button>
              <button onClick={() => { setClip({ path: normalize(menu.target!, path), cut: false }); setMenu(null) }}>Copy <kbd>Ctrl+C</kbd></button>
              <button onClick={() => { setDialog({ kind: 'rename', value: menu.target!, target: menu.target! }); setMenu(null) }}>Rename… <kbd>F2</kbd></button>
              <button className="danger" onClick={() => { setDialog({ kind: 'delete', target: menu.target! }); setMenu(null) }}>{path === TRASH ? 'Delete Permanently' : 'Move to Trash'} <kbd>Del</kbd></button>
              <hr />
              <button onClick={() => { setDialog({ kind: 'props', target: menu.target! }); setMenu(null) }}>Properties…</button>
            </>
          ) : (
            <>
              <button onClick={() => { setDialog({ kind: 'newfolder', value: 'Untitled Folder' }); setMenu(null) }}>Create Folder…</button>
              <button onClick={() => { setDialog({ kind: 'newfile', value: 'Untitled Document.txt' }); setMenu(null) }}>Create Document…</button>
              <button disabled={!clip} onClick={() => { paste(); setMenu(null) }}>Paste <kbd>Ctrl+V</kbd></button>
              <hr />
              <button onClick={() => { s.openApp('kitty', { cwd: path }); setMenu(null) }}><Terminal size={13} /> Open Terminal Here</button>
              <button onClick={() => { setHidden(!hidden); setMenu(null) }}>{hidden ? 'Hide' : 'Show'} Hidden Files <kbd>Ctrl+H</kbd></button>
              {path === TRASH && <button className="danger" onClick={() => { act(() => Object.keys((vfs.get(TRASH) as any).children).forEach((k) => vfs.remove(normalize(k, TRASH), { recursive: true }))); setMenu(null) }}>Empty Trash</button>}
            </>
          )}
        </div>
      )}

      {dialog && (
        <div className="dlg-backdrop" onMouseDown={() => setDialog(null)}>
          <div className="dlg" onMouseDown={(e) => e.stopPropagation()}>
            {dialog.kind === 'delete' ? (
              <>
                <div className="dlg-title">{path === TRASH ? 'Permanently delete' : 'Move to Trash'}</div>
                <p>{path === TRASH ? `Permanently delete "${dialog.target}"? This cannot be undone.` : `Move "${dialog.target}" to the Trash?`}</p>
              </>
            ) : dialog.kind === 'props' ? (
              <PropsView path={normalize(dialog.target, path)} />
            ) : (
              <>
                <div className="dlg-title">{dialog.kind === 'newfile' ? 'New Empty File' : dialog.kind === 'newfolder' ? 'New Folder' : 'Rename'}</div>
                <input
                  autoFocus
                  value={dialog.value}
                  onFocus={(e) => e.target.setSelectionRange(0, e.target.value.lastIndexOf('.') > 0 && dialog.kind !== 'newfolder' ? e.target.value.lastIndexOf('.') : e.target.value.length)}
                  onChange={(e) => setDialog({ ...dialog, value: e.target.value })}
                  onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') submitDialog(); if (e.key === 'Escape') setDialog(null) }}
                />
              </>
            )}
            <div className="dlg-btns">
              {dialog.kind !== 'props' && <button onClick={() => setDialog(null)}>Cancel</button>}
              <button className="primary" autoFocus={dialog.kind === 'delete' || dialog.kind === 'props'} onClick={submitDialog}>
                {dialog.kind === 'delete' ? (path === TRASH ? 'Delete' : 'Move to Trash') : dialog.kind === 'props' ? 'Close' : dialog.kind === 'rename' ? 'Rename' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function PropsView({ path }: { path: string }) {
  const n = vfs.get(path)
  if (!n) return null
  return (
    <>
      <div className="dlg-title">{basename(path)} - Properties</div>
      <table className="props">
        <tbody>
          <tr><td>Kind</td><td>{n.type === 'dir' ? 'folder' : 'file'}</td></tr>
          <tr><td>Location</td><td>{prettyPath(dirname(path))}</td></tr>
          <tr><td>Size</td><td>{n.type === 'dir' ? `${Object.keys(n.children).length} items` : `${nodeSize(n)} bytes`}</td></tr>
          <tr><td>Modified</td><td>{new Date(n.mtime).toLocaleString()}</td></tr>
          <tr><td>Owner</td><td>{n.owner}</td></tr>
          <tr><td>Permissions</td><td className="mono">{modeString(n)} ({n.mode.toString(8)})</td></tr>
        </tbody>
      </table>
      <p className="dlg-tip">Tip: change permissions in a terminal with <code>chmod</code>.</p>
    </>
  )
}
