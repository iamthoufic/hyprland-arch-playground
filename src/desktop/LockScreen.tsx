import { useEffect, useRef, useState } from 'react'
import { useSys } from '../lib/store'
import { WALLPAPERS } from '../lib/hyprconf'
import { PASSWORD } from '../shell/shell'

/** hyprlock */
export function LockScreen() {
  const wall = useSys((s) => WALLPAPERS[(s.config.wallpaper - 1) % WALLPAPERS.length])
  const [now, setNow] = useState(new Date())
  const [pw, setPw] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'fail'>('idle')
  const [fails, setFails] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    useSys.getState().markEvent('locked')
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const f = () => input.current?.focus()
    f()
    window.addEventListener('mousedown', f)
    return () => window.removeEventListener('mousedown', f)
  }, [])

  const submit = () => {
    setState('checking')
    setTimeout(() => {
      if (pw === PASSWORD) {
        useSys.getState().setUi({ locked: false })
        useSys.getState().markEvent('unlocked')
      } else {
        setState('fail')
        setFails((f) => f + 1)
        setPw('')
      }
    }, 350)
  }

  return (
    <div className="lock" style={{ background: wall.css }}>
      <div className="lock-blur" />
      <div className="lock-inner">
        <div className="lock-time">{now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</div>
        <div className="lock-date">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <div className="lock-user">arch</div>
        <div className={`lock-field ${state}`}>
          <input
            ref={input}
            type="password"
            value={pw}
            autoFocus
            placeholder={state === 'fail' ? `Authentication failed (${fails})` : state === 'checking' ? 'Checking…' : 'Password…'}
            onChange={(e) => { setPw(e.target.value); if (state === 'fail') setState('idle') }}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') submit() }}
          />
        </div>
        <div className="lock-hint">The sandbox password is <b>arch</b></div>
      </div>
    </div>
  )
}
