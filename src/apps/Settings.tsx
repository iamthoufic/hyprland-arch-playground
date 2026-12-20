import { useEffect, useRef, useState } from 'react'
import { Palette, Image, Keyboard, Info, RotateCcw, Download, Upload, HardDrive } from 'lucide-react'
import { useSys, vfs, confPath, resetSandbox, exportBackup, importBackup, savedBytes, flushSave, type Win } from '../lib/store'
import { setConfValue, setConfVar, WALLPAPERS } from '../lib/hyprconf'
import { relock } from '../lib/fullscreen'

const BORDERS: { name: string; value: string; css: string }[] = [
  { name: 'Hypr default', value: 'rgba(33ccffee) rgba(00ff99ee) 45deg', css: 'linear-gradient(45deg,#33ccff,#00ff99)' },
  { name: 'Mauve', value: 'rgba(cba6f7ff) rgba(f5c2e7ff) 45deg', css: 'linear-gradient(45deg,#cba6f7,#f5c2e7)' },
  { name: 'Sunset', value: 'rgba(fab387ff) rgba(f38ba8ff) 45deg', css: 'linear-gradient(45deg,#fab387,#f38ba8)' },
  { name: 'Arch blue', value: 'rgba(1793d1ff)', css: '#1793d1' },
  { name: 'Mint', value: 'rgba(a6e3a1ff) rgba(94e2d5ff) 90deg', css: 'linear-gradient(90deg,#a6e3a1,#94e2d5)' },
  { name: 'Mono', value: 'rgba(cdd6f4ff)', css: '#cdd6f4' },
]

type SetFn = (section: string[], key: string, value: string | number | boolean) => void

function Slider({ label, section, k, value, min, max, step = 1, set }: { label: string; section: string[]; k: string; value: number; min: number; max: number; step?: number; set: SetFn }) {
  return (
    <label className="set-row">
      <span>{label}<code>{[...section, k].join(':')}</code></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(section, k, e.target.value)} />
      <b>{value}</b>
    </label>
  )
}
function Toggle({ label, section, k, value, set }: { label: string; section: string[]; k: string; value: boolean; set: SetFn }) {
  const anim = section[0] === 'animations'
  return (
    <label className="set-row">
      <span>{label}<code>{[...section, k].join(':')}</code></span>
      <button className={`switch ${value ? 'on' : ''}`} onClick={() => set(section, k, value ? (anim ? 'no' : 'false') : (anim ? 'yes' : 'true'))}><i /></button>
    </label>
  )
}

export function Settings({ win }: { win: Win }) {
  void win
  const config = useSys((s) => s.config)
  const skipBoot = useSys((s) => s.skipBoot)
  const holdEsc = useSys((s) => s.holdEsc)
  const installed = useSys((s) => s.installed)
  const [tab, setTab] = useState<'look' | 'wall' | 'keys' | 'about'>('look')
  const [confirmReset, setConfirmReset] = useState(false)

  const apply = (fn: (t: string) => string) => {
    const t = vfs.read(confPath())
    vfs.write(confPath(), fn(t))
    useSys.getState().reloadConfig()
    useSys.getState().markEvent('settings-change')
  }
  const set = (section: string[], key: string, value: string | number | boolean) =>
    apply((t) => setConfValue(t, section, key, typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value)))

  return (
    <div className="settings">
      <div className="set-side">
        <div className="set-brand">Hyprland Settings</div>
        <button className={tab === 'look' ? 'on' : ''} onClick={() => setTab('look')}><Palette size={16} /> Look &amp; Feel</button>
        <button className={tab === 'wall' ? 'on' : ''} onClick={() => setTab('wall')}><Image size={16} /> Wallpaper</button>
        <button className={tab === 'keys' ? 'on' : ''} onClick={() => setTab('keys')}><Keyboard size={16} /> Keyboard</button>
        <button className={tab === 'about' ? 'on' : ''} onClick={() => setTab('about')}><Info size={16} /> About &amp; Sandbox</button>
        <div className="set-note">Every change here is written to <code>~/.config/hypr/hyprland.conf</code>. Open it in Mousepad or nano to see how it's done.</div>
      </div>
      <div className="set-main">
        {tab === 'look' && (
          <>
            <h3>Gaps &amp; borders</h3>
            <Slider set={set} label="Inner gaps" section={['general']} k="gaps_in" value={config.gaps_in} min={0} max={30} />
            <Slider set={set} label="Outer gaps" section={['general']} k="gaps_out" value={config.gaps_out} min={0} max={60} />
            <Slider set={set} label="Border size" section={['general']} k="border_size" value={config.border_size} min={0} max={8} />
            <Slider set={set} label="Rounding" section={['decoration']} k="rounding" value={config.rounding} min={0} max={30} />
            <div className="set-row">
              <span>Active border<code>general:col.active_border</code></span>
              <div className="swatches">
                {BORDERS.map((b) => (
                  <button key={b.name} title={b.name} className="swatch" style={{ background: b.css }} onClick={() => set(['general'], 'col.active_border', b.value)} />
                ))}
              </div>
            </div>
            <h3>Effects</h3>
            <Slider set={set} label="Inactive window opacity" section={['decoration']} k="inactive_opacity" value={config.inactive_opacity} min={0.5} max={1} step={0.01} />
            <Toggle set={set} label="Blur behind windows" section={['decoration', 'blur']} k="enabled" value={config.blur} />
            <Toggle set={set} label="Animations" section={['animations']} k="enabled" value={config.animations} />
            <label className="set-row">
              <span>Focus follows mouse<code>input:follow_mouse</code></span>
              <button className={`switch ${config.follow_mouse ? 'on' : ''}`} onClick={() => set(['input'], 'follow_mouse', config.follow_mouse ? '0' : '1')}><i /></button>
            </label>
          </>
        )}
        {tab === 'wall' && (
          <>
            <h3>Wallpaper</h3>
            <div className="walls">
              {WALLPAPERS.map((w, i) => (
                <button key={w.name} className={`wall ${config.wallpaper === i + 1 ? 'on' : ''}`} onClick={() => set(['misc'], 'wallpaper', i + 1)}>
                  <div className="wall-prev" style={{ background: w.css }} />
                  <span>{w.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {tab === 'keys' && (
          <>
            <h3>Main modifier</h3>
            <p className="set-p">The <code>$mainMod</code> key used by every Hyprland shortcut. Real Hyprland setups use <b>SUPER</b> (the Windows key), but on Windows the OS grabs that key before the browser sees it, so the sandbox defaults to <b>ALT</b>.</p>
            <div className="seg">
              {['ALT', 'SUPER', 'CTRL ALT'].map((m) => (
                <button key={m} className={config.mainMod === m ? 'on' : ''} onClick={() => apply((t) => setConfVar(t, '$mainMod', m))}>{m}</button>
              ))}
            </div>
            <p className="set-p">Want to change a single shortcut? Edit the <code>bind = …</code> lines in hyprland.conf and run <code>hyprctl reload</code>.</p>
            <button className="btn" onClick={() => useSys.getState().setUi({ cheatOpen: true })}>Show all keybindings</button>
            <button className="btn" onClick={() => useSys.getState().openApp('mousepad', { path: confPath() })}>Open hyprland.conf</button>
          </>
        )}
        {tab === 'about' && (
          <>
            <h3>About</h3>
            <table className="props">
              <tbody>
                <tr><td>OS</td><td>Arch Linux (simulated)</td></tr>
                <tr><td>Compositor</td><td>Hyprland {installed.hyprland}</td></tr>
                <tr><td>Kernel</td><td>{installed.linux}</td></tr>
                <tr><td>Packages</td><td>{Object.keys(installed).length} in the sandbox repo</td></tr>
              </tbody>
            </table>
            <p className="set-p">Archland is an unofficial practice sandbox that runs entirely in your browser. It isn't affiliated with Arch Linux or Hyprland. Nothing here touches your real computer, and your progress is saved on this device only.</p>
            <label className="set-row">
              <span>Skip the boot animation</span>
              <button className={`switch ${skipBoot ? 'on' : ''}`} onClick={() => useSys.getState().setUi({ skipBoot: !skipBoot })}><i /></button>
            </label>
            <h3>Fullscreen</h3>
            <p className="set-p">Press <kbd>F11</kbd> (or ⛶ in the bar) and every key goes to Arch, including the Windows key, Alt+Tab and Alt+F4. This works in Chrome, Edge and Opera.</p>
            <label className="set-row">
              <span>Hold Esc to leave fullscreen (so a quick Esc reaches vim and wofi)</span>
              <button className={`switch ${holdEsc ? 'on' : ''}`} onClick={() => { useSys.getState().setUi({ holdEsc: !holdEsc }); setTimeout(() => void relock(), 0) }}><i /></button>
            </label>
            <DataSection />
            <h3>Reset</h3>
            {!confirmReset ? (
              <button className="btn danger" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Reset the whole sandbox…</button>
            ) : (
              <div className="confirm-box">
                <p>This wipes every file you made, installed packages, settings and mission progress, then reboots. It can't be undone.</p>
                <button className="btn" onClick={() => setConfirmReset(false)}>Cancel</button>
                <button className="btn danger" onClick={resetSandbox}>Yes, reset everything</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function DataSection() {
  const [bytes, setBytes] = useState(0)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    flushSave()
    setBytes(savedBytes())
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {})
  }, [])
  const kb = bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`
  return (
    <>
      <h3>Your data</h3>
      <p className="set-p">
        <HardDrive size={13} style={{ verticalAlign: '-2px' }} /> Everything you do (files, installed packages, settings, open windows, command history and mission progress) is
        saved on <b>this device</b> in your browser's local storage. It's never sent to a server. It is using <b>{kb}</b>
        {persisted === true && ', and your browser has marked it as persistent so it will not be cleared automatically'}
        {persisted === false && '. Clearing your browser data for this site will erase it, so export a backup if you care about it'}.
      </p>
      <div className="set-row" style={{ gap: 8, justifyContent: 'flex-start' }}>
        <button className="btn" onClick={exportBackup}><Download size={14} /> Export backup</button>
        <button className="btn" onClick={() => file.current?.click()}><Upload size={14} /> Import backup…</button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            setErr((await importBackup(f)) ?? '')
          }}
        />
      </div>
      {err && <p className="set-p" style={{ color: 'var(--red)' }}>{err}</p>}
      <p className="set-p">A backup is a single .json file. Use it to move your sandbox to another browser or computer. Importing one replaces everything here.</p>
    </>
  )
}
