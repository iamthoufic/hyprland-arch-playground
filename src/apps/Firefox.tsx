import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCw, Home, Lock, Plus, X, Search } from 'lucide-react'
import { useSys, type Win } from '../lib/store'

type Tab = { id: number; url: string; history: string[]; pos: number }
let nextTab = 1

const INTERNAL: Record<string, { title: string; body: JSX.Element }> = {}

function Page({ url, go }: { url: string; go: (u: string) => void }) {
  const [q, setQ] = useState('')
  if (url === 'about:home' || url === 'about:newtab') {
    return (
      <div className="ff-home">
        <div className="ff-logo">🦊</div>
        <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(q.trim()) }}>
          <div className="ff-search"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or enter address" autoFocus /></div>
        </form>
        <div className="ff-tiles">
          {[['archland:guide', '📘', 'Linux for Windows users'], ['archland:pacman', '📦', 'pacman cheat sheet'], ['archland:hyprland', '🪟', 'Hyprland keybinds'], ['https://archlinux.org', '🌐', 'archlinux.org']].map(([u, i, t]) => (
            <button key={u} className="ff-tile" onClick={() => go(u)}><span>{i}</span>{t}</button>
          ))}
        </div>
      </div>
    )
  }
  if (url === 'archland:guide') {
    return (
      <div className="ff-doc">
        <h1>Linux for Windows users</h1>
        <table>
          <thead><tr><th>Windows</th><th>Arch Linux</th></tr></thead>
          <tbody>
            {[['C:\\Users\\you', '/home/arch  (shortcut: ~)'], ['C:\\Program Files', '/usr/bin, /usr/lib'], ['Registry', 'text files in /etc and ~/.config'], ['Administrator / UAC', 'sudo'], ['Task Manager', 'btop, htop, ps, kill'], ['Windows Update + installers', 'sudo pacman -Syu / sudo pacman -S <app>'], ['Services (services.msc)', 'systemctl'], ['Event Viewer', 'journalctl'], ['File Explorer', 'Thunar (ALT+E)'], ['Notepad', 'nano, Mousepad'], ['dir / cls / copy / move / del', 'ls / clear / cp / mv / rm'], ['Backslashes \\', 'Forward slashes /'], ['Drive letters', 'one tree starting at /'], ['File extensions decide what runs', 'the executable bit (chmod +x)']].map(([a, b]) => <tr key={a}><td>{a}</td><td><code>{b}</code></td></tr>)}
          </tbody>
        </table>
        <h2>Three things that surprise everyone</h2>
        <ol>
          <li>Everything is case-sensitive: <code>Documents</code> and <code>documents</code> are different folders.</li>
          <li>Typing a password in the terminal shows nothing at all. That's on purpose.</li>
          <li>Hidden files start with a dot. Show them with <code>ls -a</code> or Ctrl+H in Thunar.</li>
        </ol>
      </div>
    )
  }
  if (url === 'archland:pacman') {
    return (
      <div className="ff-doc">
        <h1>pacman cheat sheet</h1>
        <table><tbody>
          {[['sudo pacman -Syu', 'update everything'], ['sudo pacman -S pkg', 'install'], ['sudo pacman -Rns pkg', 'uninstall cleanly'], ['pacman -Ss word', 'search'], ['pacman -Si pkg', 'details about a package'], ['pacman -Q', 'list installed'], ['pacman -Qi pkg', 'details about an installed package'], ['pacman -Ql pkg', 'files a package installed'], ['yay -S pkg', 'install from the AUR (no sudo!)']].map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td>{b}</td></tr>)}
        </tbody></table>
      </div>
    )
  }
  if (url === 'archland:hyprland') {
    const mod = useSys.getState().config.mainMod
    return (
      <div className="ff-doc">
        <h1>Hyprland keybinds (this sandbox)</h1>
        <p>All of them come from <code>~/.config/hypr/hyprland.conf</code>; change them there.</p>
        <table><tbody>
          {[['Q / Enter', 'terminal'], ['R or D', 'app launcher'], ['E', 'file manager'], ['B', 'browser'], ['C', 'close window'], ['V', 'float'], ['F', 'fullscreen'], ['J', 'toggle split'], ['L', 'lock'], ['M', 'exit Hyprland'], ['1…0', 'workspace'], ['SHIFT + 1…0', 'move window to workspace'], ['arrows', 'focus'], ['SHIFT + arrows', 'swap'], ['CTRL + arrows', 'resize'], ['/', 'cheat sheet'], ['T', 'tutor'], ['S', 'settings']].map(([a, b]) => <tr key={a}><td><kbd>{mod}</kbd> + {a}</td><td>{b}</td></tr>)}
        </tbody></table>
      </div>
    )
  }
  const host = url.replace(/^\w+:\/\//, '').split('/')[0]
  return (
    <div className="ff-error">
      <div className="ff-err-icon">🔌</div>
      <h1>Hmm. We're having trouble finding that site.</h1>
      <p>We can't connect to the server at <b>{host}</b>.</p>
      <p className="ff-sub">Archland runs entirely in your browser and has no real internet connection. The built-in pages still work:</p>
      <div className="ff-tiles small">
        <button className="ff-tile" onClick={() => go('archland:guide')}>📘 Linux for Windows users</button>
        <button className="ff-tile" onClick={() => go('archland:pacman')}>📦 pacman cheat sheet</button>
        <button className="ff-tile" onClick={() => go('archland:hyprland')}>🪟 Hyprland keybinds</button>
      </div>
    </div>
  )
}
void INTERNAL

function normalizeUrl(u: string) {
  if (/^(about|archland):/.test(u)) return u
  if (/^https?:\/\//.test(u)) return u
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(u)) return 'https://' + u
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(u)
}

function titleOf(url: string) {
  if (url === 'about:home' || url === 'about:newtab') return 'New Tab'
  if (url === 'archland:guide') return 'Linux for Windows users'
  if (url === 'archland:pacman') return 'pacman cheat sheet'
  if (url === 'archland:hyprland') return 'Hyprland keybinds'
  return 'Problem loading page'
}

export function Firefox({ win, focused }: { win: Win; focused: boolean }) {
  const first = win.props.url ? normalizeUrl(win.props.url) : 'about:home'
  const [tabs, setTabs] = useState<Tab[]>([{ id: nextTab++, url: first, history: [first], pos: 0 }])
  const [active, setActive] = useState(tabs[0].id)
  const tab = tabs.find((t) => t.id === active) ?? tabs[0]
  const [addr, setAddr] = useState(tab.url)
  const addrRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => setAddr(tab.url === 'about:home' ? '' : tab.url), [tab.url, active])
  useEffect(() => {
    useSys.getState().setTitle(win.id, `${titleOf(tab.url)} — Mozilla Firefox`)
  }, [tab.url, win.id])
  useEffect(() => {
    if (focused && tab.url === 'about:home') addrRef.current?.focus({ preventScroll: true })
  }, [focused, tab.url])

  const update = (fn: (t: Tab) => Tab) => setTabs((ts) => ts.map((t) => (t.id === active ? fn(t) : t)))
  const go = (raw: string) => {
    const u = normalizeUrl(raw)
    setLoading(true)
    setTimeout(() => setLoading(false), /^https?:/.test(u) ? 900 : 150)
    update((t) => ({ ...t, url: u, history: [...t.history.slice(0, t.pos + 1), u], pos: t.pos + 1 }))
  }
  const step = (d: number) => update((t) => {
    const pos = Math.max(0, Math.min(t.history.length - 1, t.pos + d))
    return { ...t, pos, url: t.history[pos] }
  })
  const newTab = () => {
    const t = { id: nextTab++, url: 'about:newtab', history: ['about:newtab'], pos: 0 }
    setTabs((ts) => [...ts, t])
    setActive(t.id)
  }
  const closeTab = (id: number) => {
    if (tabs.length === 1) { useSys.getState().closeWindow(win.id); return }
    const i = tabs.findIndex((t) => t.id === id)
    const rest = tabs.filter((t) => t.id !== id)
    setTabs(rest)
    if (id === active) setActive(rest[Math.max(0, i - 1)].id)
  }

  return (
    <div className="firefox" onKeyDown={(e) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); addrRef.current?.select() }
    }}>
      <div className="ff-tabs">
        {tabs.map((t) => (
          <div key={t.id} className={`ff-tab ${t.id === active ? 'on' : ''}`} onClick={() => setActive(t.id)}>
            <span>{titleOf(t.url)}</span>
            <button onClick={(e) => { e.stopPropagation(); closeTab(t.id) }}><X size={12} /></button>
          </div>
        ))}
        <button className="ff-newtab" onClick={newTab}><Plus size={14} /></button>
      </div>
      <div className="ff-nav">
        <button disabled={tab.pos === 0} onClick={() => step(-1)}><ArrowLeft size={15} /></button>
        <button disabled={tab.pos >= tab.history.length - 1} onClick={() => step(1)}><ArrowRight size={15} /></button>
        <button onClick={() => go(tab.url)}><RotateCw size={14} /></button>
        <button onClick={() => go('about:home')}><Home size={14} /></button>
        <form className="ff-url" onSubmit={(e) => { e.preventDefault(); if (addr.trim()) go(addr.trim()) }}>
          {/^https:/.test(tab.url) && <Lock size={12} />}
          <input ref={addrRef} value={addr} placeholder="Search or enter address" onChange={(e) => setAddr(e.target.value)} onFocus={(e) => e.target.select()} />
        </form>
      </div>
      {loading && <div className="ff-loading" />}
      <div className="ff-page">{loading && /^https?:/.test(tab.url) ? <div className="ff-blank" /> : <Page url={tab.url} go={go} />}</div>
    </div>
  )
}
