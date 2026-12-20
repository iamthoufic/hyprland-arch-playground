import { useEffect, useState } from 'react'
import { GraduationCap, BookOpen, Maximize2, Compass } from 'lucide-react'
import { useSys } from '../lib/store'
import { enterFullscreen, canFullscreen } from '../lib/fullscreen'

// First-run guide: how to get around, shown once on the first desktop session.
export function Welcome() {
  const seen = useSys((s) => !!s.events['welcome-v2'])
  const mod = useSys((s) => s.config.mainMod)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (seen) return
    const t = setTimeout(() => setOpen(true), 500)
    return () => clearTimeout(t)
  }, [seen])

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  })

  if (!open || seen) return null
  const close = () => {
    setOpen(false)
    useSys.getState().markEvent('welcome-v2')
  }
  const then = (fn: () => void) => () => {
    close()
    fn()
  }
  const K = ({ k }: { k: string }) => <kbd>{k}</kbd>
  const M = ({ k }: { k: string }) => <><K k={mod} />+<K k={k} /></>

  return (
    <div className="welcome-back" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="welcome" role="dialog" aria-label="Welcome to Archland">
        <div className="wl-kicker">welcome to archland</div>
        <h1>Your Arch Linux desktop, in a browser tab.</h1>
        <p className="wl-lede">
          This is Hyprland, a keyboard-driven desktop. Windows open side by side instead of overlapping, and almost
          everything is done with shortcuts. Nothing you do here can touch your real computer.
        </p>

        <div className="wl-grid">
          <section>
            <h3>The one key to know</h3>
            <p><K k={mod} /> starts every desktop shortcut. On a real Arch install it's the Windows key; your browser keeps that key for itself, so the sandbox uses {mod} instead.</p>
          </section>
          <section>
            <h3>Get around</h3>
            <ul>
              <li><M k="Q" /> terminal</li>
              <li><M k="R" /> find and open apps</li>
              <li><M k="C" /> close the window</li>
              <li><M k="1" /> … <M k="5" /> switch workspace</li>
            </ul>
          </section>
          <section>
            <h3>When you're stuck</h3>
            <ul>
              <li><K k="F1" /> every command, with examples</li>
              <li><M k="/" /> every keyboard shortcut</li>
              <li><M k="T" /> guided missions</li>
              <li>Type <code>tldr ls</code> in a terminal</li>
            </ul>
          </section>
          <section>
            <h3>Feels cramped?</h3>
            <p>
              Press <K k="F11" /> for fullscreen. Then every key goes to Arch, even the Windows key, Alt+Tab and Alt+F4.{' '}
              <K k="Esc" /> gives your keyboard back to Windows.
            </p>
          </section>
        </div>

        <div className="wl-actions">
          <button className="wl-primary" onClick={then(() => useSys.getState().openApp('tutor'))}><GraduationCap size={16} /> Start the guided missions</button>
          <button onClick={then(() => useSys.getState().openApp('commands'))}><BookOpen size={16} /> Browse commands</button>
          {canFullscreen() && <button onClick={then(() => void enterFullscreen())}><Maximize2 size={16} /> Go fullscreen</button>}
          <button className="wl-ghost" onClick={close}><Compass size={16} /> Just explore</button>
        </div>
      </div>
    </div>
  )
}
