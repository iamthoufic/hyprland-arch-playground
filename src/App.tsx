import { useEffect, useState } from 'react'
import { useSys } from './lib/store'
import { Desktop } from './desktop/Desktop'
import { Boot, Login, TtySession, Starting, Shutdown, Off } from './screens/Screens'
import './shell/exec'
import './lib/rice'

function SmallScreenNotice() {
  const [small, setSmall] = useState(() => window.innerWidth < 760 || window.matchMedia('(pointer: coarse)').matches)
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const f = () => setSmall(window.innerWidth < 760)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  if (!small || dismissed) return null
  return (
    <div className="small-notice">
      <div>
        <b>Archland works best on a computer with a keyboard.</b>
        <p>It's a keyboard-driven Linux desktop. On a phone you can look around, but most practice needs real keys.</p>
        <button onClick={() => setDismissed(true)}>Continue anyway</button>
      </div>
    </div>
  )
}

export default function App() {
  const stage = useSys((s) => s.stage)
  return (
    <>
      {stage === 'boot' && <Boot />}
      {stage === 'login' && <Login />}
      {stage === 'tty' && <TtySession />}
      {stage === 'starting' && <Starting />}
      {stage === 'desktop' && <Desktop />}
      {stage === 'shutdown' && <Shutdown />}
      {stage === 'off' && <Off />}
      <SmallScreenNotice />
      <div className="disclaimer">Archland: unofficial practice sandbox · not affiliated with Arch Linux or Hyprland</div>
    </>
  )
}
