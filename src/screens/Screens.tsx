import { useEffect, useRef, useState } from 'react'
import { useSys } from '../lib/store'
import { power } from '../lib/power'
import { PASSWORD } from '../shell/shell'
import { Terminal } from '../terminal/Terminal'

const OK = '[  \x1b[1;32mOK\x1b[0m  ]'
const BOOT_LINES = [
  ':: running early hook [udev]',
  'Starting systemd-udevd version 256.8-1-arch',
  ':: running hook [udev]',
  ':: Triggering uevents...',
  ':: performing fsck on \'/dev/nvme0n1p2\'',
  '/dev/nvme0n1p2: clean, 412883/30654464 files, 15981027/122654464 blocks',
  ':: mounting \'/dev/nvme0n1p2\' on real root',
  '',
  'Welcome to \x1b[1;36mArch Linux\x1b[0m!',
  '',
  `${OK} Created slice Slice /system/getty.`,
  `${OK} Created slice User and Session Slice.`,
  `${OK} Started Dispatch Password Requests to Console Directory Watch.`,
  `${OK} Reached target Local Encrypted Volumes.`,
  `${OK} Reached target Path Units.`,
  `${OK} Reached target Remote File Systems.`,
  `${OK} Listening on Process Core Dump Socket.`,
  `${OK} Listening on Journal Socket.`,
  `${OK} Listening on udev Control Socket.`,
  `         Mounting Huge Pages File System...`,
  `         Starting Journal Service...`,
  `         Starting Load Kernel Modules...`,
  `${OK} Mounted Huge Pages File System.`,
  `${OK} Finished Load Kernel Modules.`,
  `${OK} Started Journal Service.`,
  `${OK} Reached target Local File Systems.`,
  `         Starting Network Time Synchronization...`,
  `${OK} Started Network Time Synchronization.`,
  `${OK} Reached target System Time Set.`,
  `${OK} Started D-Bus System Message Bus.`,
  `${OK} Reached target Basic System.`,
  `         Starting Network Manager...`,
  `         Starting User Login Management...`,
  `${OK} Started Network Manager.`,
  `${OK} Reached target Network.`,
  `${OK} Started User Login Management.`,
  `${OK} Started Getty on tty1.`,
  `${OK} Reached target Login Prompts.`,
  `${OK} Reached target Multi-User System.`,
  `${OK} Reached target Graphical Interface.`,
]

function Colored({ text }: { text: string }) {
  const parts = text.split(/(\x1b\[[0-9;]*m)/)
  let color: string | undefined
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith('\x1b')) {
          color = p === '\x1b[1;32m' ? '#55ff55' : p === '\x1b[1;36m' ? '#55ffff' : undefined
          return null
        }
        return <span key={i} style={color ? { color, fontWeight: 700 } : undefined}>{p}</span>
      })}
    </>
  )
}

export function Boot() {
  const [n, setN] = useState(0)
  const [phase, setPhase] = useState<'bios' | 'grub' | 'log'>('bios')
  const skip = useSys((s) => s.skipBoot)
  useEffect(() => {
    if (skip) { useSys.getState().setStage('login'); return }
    const t1 = setTimeout(() => setPhase('grub'), 1800)
    const t2 = setTimeout(() => setPhase('log'), 3000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [skip])
  useEffect(() => {
    if (phase !== 'log') return
    if (n >= BOOT_LINES.length) {
      const t = setTimeout(() => useSys.getState().setStage('login'), 500)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setN((x) => x + 1), 25 + Math.random() * 70)
    return () => clearTimeout(t)
  }, [n, phase])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === ' ') useSys.getState().setStage('login') }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  if (phase === 'bios') {
    return (
      <div className="screen splash">
        <div className="sp-glow" />
        <div className="sp-center">
          <svg className="sp-mark" viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <linearGradient id="spg" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor="#1793d1" />
                <stop offset="1" stopColor="#89dceb" />
              </linearGradient>
            </defs>
            <path d="M10 52 L32 10 L54 52" fill="none" stroke="url(#spg)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="44" r="4.2" fill="#cba6f7" />
          </svg>
          <div className="sp-word">archland</div>
          <div className="sp-tag">arch linux <span>·</span> hyprland <span>·</span> practice sandbox</div>
          <div className="sp-bar"><i /></div>
        </div>
        <div className="sp-foot"><kbd>Esc</kbd> skip boot</div>
      </div>
    )
  }
  if (phase === 'grub') {
    return (
      <div className="screen grub term-font">
        <div className="grub-title">GNU GRUB  version 2:2.12-3</div>
        <div className="grub-box">
          <div className="grub-item sel">*Arch Linux</div>
          <div className="grub-item">Advanced options for Arch Linux</div>
          <div className="grub-item">UEFI Firmware Settings</div>
        </div>
        <div className="grub-help">Use the ↑ and ↓ keys to select which entry is highlighted.<br />The highlighted entry will be executed automatically in 1s.</div>
      </div>
    )
  }
  return (
    <div className="screen boot term-font">
      {BOOT_LINES.slice(0, n).map((l, i) => <div key={i} className="tline"><Colored text={l} /></div>)}
      <div className="boot-skip">press Esc to skip</div>
    </div>
  )
}

/** TTY login: archlinux login: arch / Password: arch */
export function Login() {
  const [lines, setLines] = useState<string[]>(['', 'Arch Linux 6.12.4-arch1-1 (tty1)', ''])
  const [step, setStep] = useState<'user' | 'pass' | 'wait'>('user')
  const [user, setUser] = useState('')
  const [val, setVal] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const f = () => input.current?.focus()
    f()
    window.addEventListener('mousedown', f)
    return () => window.removeEventListener('mousedown', f)
  }, [step])

  const submit = () => {
    if (step === 'user') {
      setLines((l) => [...l, `archlinux login: ${val}`])
      setUser(val.trim())
      setVal('')
      setStep('pass')
      return
    }
    setLines((l) => [...l, 'Password: '])
    const u = user, p = val
    setVal('')
    setStep('wait')
    setTimeout(() => {
      if (u === 'arch' && p === PASSWORD) {
        const last = new Date(Date.now() - 3600_000 * 5).toString().slice(0, 24)
        setLines((l) => [...l, `Last login: ${last} on tty1`, '', '\x1b[2m[LOG] exec Hyprland (from ~/.bash_profile)\x1b[0m'])
        useSys.getState().markEvent('login')
        setTimeout(() => useSys.getState().setStage('starting'), 900)
      } else {
        setLines((l) => [...l, '', 'Login incorrect', ''])
        setStep('user')
      }
    }, 600)
  }

  return (
    <div className="screen tty-login term-font" onClick={() => input.current?.focus()}>
      {lines.map((l, i) => <div key={i} className="tline"><Colored text={l || ' '} /></div>)}
      {step !== 'wait' && (
        <div className="tline">
          {step === 'user' ? `archlinux login: ${val}` : 'Password: '}
          <span className="tcursor blink tty-cur"> </span>
        </div>
      )}
      <input
        ref={input}
        className="ghost-input"
        type={step === 'pass' ? 'password' : 'text'}
        value={val}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
      />
      <div className="login-hint">
        <b>Archland</b>: an unofficial Arch Linux + Hyprland practice sandbox.<br />
        Log in with user <b>arch</b> and password <b>arch</b>. (Linux doesn't show anything while you type a password.)
      </div>
    </div>
  )
}

/** Text console after exiting Hyprland. Type `Hyprland` to start it again. */
export function TtySession() {
  return (
    <div className="screen tty-session">
      <Terminal
        mode="tty"
        focused
        onExit={() => useSys.getState().setStage('login')}
        onShell={(sh) => {
          sh.io.write('\n\x1b[2mHyprland exited. You are on the text console (tty1).\nType \x1b[0m\x1b[1mHyprland\x1b[0m\x1b[2m to start the desktop again, or \x1b[0m\x1b[1mexit\x1b[0m\x1b[2m to log out.\x1b[0m\n\n')
        }}
      />
    </div>
  )
}

export function Starting() {
  useEffect(() => {
    useSys.getState().reloadConfig()
    const t = setTimeout(() => useSys.getState().setStage('desktop'), 1100)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="screen starting">
      <div className="hypr-splash">
        <div className="hypr-mark" />
        <div className="hypr-name">Hyprland</div>
      </div>
    </div>
  )
}

const DOWN_LINES = [
  `${OK} Removed slice Slice /system/modprobe.`,
  `${OK} Stopped target Graphical Interface.`,
  `${OK} Stopped target Multi-User System.`,
  `${OK} Stopped target Login Prompts.`,
  `         Stopping Network Manager...`,
  `         Stopping User Login Management...`,
  `${OK} Stopped Network Manager.`,
  `${OK} Stopped User Login Management.`,
  `${OK} Stopped target Network.`,
  `${OK} Unmounted /boot.`,
  `${OK} Reached target Unmount All Filesystems.`,
  `${OK} Finished System ${'{'}mode{'}'}.`,
  `${OK} Reached target System ${'{'}mode{'}'}.`,
]

export function Shutdown() {
  const [n, setN] = useState(0)
  const mode = power.mode
  useEffect(() => {
    if (n >= DOWN_LINES.length) {
      const t = setTimeout(() => useSys.getState().setStage(mode === 'reboot' ? 'boot' : 'off'), 600)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setN((x) => x + 1), 70)
    return () => clearTimeout(t)
  }, [n, mode])
  const word = mode === 'reboot' ? 'Reboot' : 'Power-Off'
  return (
    <div className="screen boot term-font">
      {DOWN_LINES.slice(0, n).map((l, i) => <div key={i} className="tline"><Colored text={l.replace('{mode}', word)} /></div>)}
      {n >= DOWN_LINES.length && <div className="tline">{mode === 'reboot' ? '[  ' + (n % 2 ? '*' : ' ') + '  ] reboot: Restarting system' : 'reboot: Power down'}</div>}
    </div>
  )
}

export function Off() {
  return (
    <div className="screen poweroff">
      <button className="power-on" onClick={() => useSys.getState().setStage('boot')} title="Power on">
        <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.77.04" /></svg>
      </button>
      <div className="off-text">The machine is off. Press the button to boot.</div>
    </div>
  )
}
