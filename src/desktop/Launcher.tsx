import { useEffect, useMemo, useRef, useState } from 'react'
import { useSys, APP_META, type AppId } from '../lib/store'
import { AppIcon } from './AppIcon'

type Entry = { id: string; name: string; desc: string; icon: string; run: () => void }

/** wofi --show drun */
export function Launcher() {
  const installed = useSys((s) => s.installed)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const entries = useMemo<Entry[]>(() => {
    const s = useSys.getState()
    const list: Entry[] = []
    for (const [id, m] of Object.entries(APP_META) as [AppId, (typeof APP_META)[AppId]][]) {
      if (!installed[m.pkg]) continue
      list.push({ id, name: m.name, desc: m.desc, icon: m.icon, run: () => s.openApp(id) })
    }
    if (installed.btop) list.push({ id: 'btop', name: 'btop++', desc: 'Resource monitor (in kitty)', icon: 'activity', run: () => s.openApp('kitty', { cmd: 'btop' }) })
    if (installed.htop) list.push({ id: 'htop', name: 'htop', desc: 'Interactive process viewer (in kitty)', icon: 'activity', run: () => s.openApp('kitty', { cmd: 'htop' }) })
    list.push({ id: 'cheat', name: 'Keybindings', desc: 'Cheat sheet of all shortcuts', icon: 'keyboard', run: () => s.setUi({ cheatOpen: true }) })
    list.push({ id: 'lock', name: 'Lock Screen', desc: 'hyprlock', icon: 'lock', run: () => s.setUi({ locked: true }) })
    return list
  }, [installed])

  const filtered = entries.filter((e) => (e.name + ' ' + e.desc + ' ' + e.id).toLowerCase().includes(q.toLowerCase()))

  useEffect(() => {
    input.current?.focus()
  }, [])
  useEffect(() => setSel(0), [q])

  const close = () => useSys.getState().setUi({ launcherOpen: false })
  const launch = (e?: Entry) => {
    if (!e) return
    close()
    e.run()
    useSys.getState().markEvent('launcher')
  }

  return (
    <div className="launcher-backdrop" onMouseDown={close}>
      <div className="launcher" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          className="launcher-input"
          placeholder="Search apps..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close()
            else if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) { e.preventDefault(); setSel((s) => Math.min(filtered.length - 1, s + 1)) }
            else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
            else if (e.key === 'Enter') launch(filtered[sel])
          }}
        />
        <div className="launcher-list">
          {filtered.map((e, i) => (
            <div key={e.id} className={`launcher-item ${i === sel ? 'sel' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => launch(e)}>
              <AppIcon name={e.icon} size={22} />
              <div>
                <div className="li-name">{e.name}</div>
                <div className="li-desc">{e.desc}</div>
              </div>
            </div>
          ))}
          {!filtered.length && <div className="launcher-empty">No matches. Missing an app? Install it with pacman.</div>}
        </div>
      </div>
    </div>
  )
}
