import { useEffect } from 'react'
import { useSys } from '../lib/store'
import { powerAction } from '../lib/power'
import { AppIcon } from './AppIcon'

/** wlogout-style power menu */
export function PowerMenu() {
  const close = () => useSys.getState().setUi({ powerOpen: false })
  const items = [
    { key: 'l', icon: 'lock', label: 'Lock', run: () => useSys.getState().setUi({ powerOpen: false, locked: true }) },
    { key: 'e', icon: 'logout', label: 'Logout', run: () => useSys.getState().exitHyprland() },
    { key: 'u', icon: 'suspend', label: 'Suspend', run: () => useSys.getState().setUi({ powerOpen: false, locked: true }) },
    { key: 'r', icon: 'reboot', label: 'Reboot', run: () => powerAction('reboot') },
    { key: 's', icon: 'power', label: 'Shutdown', run: () => powerAction('poweroff') },
  ]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const it = items.find((i) => i.key === e.key.toLowerCase())
      if (it && !e.altKey && !e.ctrlKey) { e.preventDefault(); it.run() }
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="overlay power-overlay" onMouseDown={close}>
      <div className="power-menu" onMouseDown={(e) => e.stopPropagation()}>
        {items.map((i) => (
          <button key={i.label} className="power-btn" onClick={i.run}>
            <AppIcon name={i.icon} size={44} />
            <span>{i.label}</span>
            <kbd>{i.key}</kbd>
          </button>
        ))}
      </div>
    </div>
  )
}
