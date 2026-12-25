import { useEffect, useRef, useState } from 'react'
import { Cpu, MemoryStick, Wifi, WifiOff, Volume2, VolumeX, BatteryMedium, Power, Bluetooth, LayoutGrid, HelpCircle, Palette, Maximize2, Minimize2 } from 'lucide-react'
import { useFullscreen, toggleFullscreen } from '../lib/fullscreen'
import { useSys } from '../lib/store'
import { systemStats } from '../lib/processes'

/** Space each bar style takes from the tiling area. */
export const BAR_RESERVED = { pills: 42, islands: 44, solid: 34, minimal: 34 }

type Pop = 'vol' | 'net' | 'bat' | 'cal' | null

export function Waybar({ hidden }: { hidden: boolean }) {
  const windows = useSys((s) => s.windows)
  const activeWs = useSys((s) => s.activeWs)
  const focused = useSys((s) => s.focused)
  const volume = useSys((s) => s.volume)
  const muted = useSys((s) => s.muted)
  const net = useSys((s) => s.services.NetworkManager?.active)
  const bt = useSys((s) => s.services.bluetooth?.active)
  const mod = useSys((s) => s.config.mainMod)
  const style = useSys((s) => s.config.bar)
  const pos = useSys((s) => s.config.barPos)
  const full = useFullscreen()
  const [now, setNow] = useState(new Date())
  const [stats, setStats] = useState(systemStats)
  const [showDate, setShowDate] = useState(false)
  const [pop, setPop] = useState<Pop>(null)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = setInterval(() => {
      setNow(new Date())
      setStats(systemStats())
    }, 2000)
    return () => clearInterval(t)
  }, [])

  // close popups on an outside click
  useEffect(() => {
    if (!pop) return
    const down = (e: MouseEvent) => { if (!bar.current?.contains(e.target as Node)) setPop(null) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPop(null) }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [pop])

  const occupied = new Set(Object.values(windows).map((w) => w.ws))
  const wsList = [...new Set([1, 2, 3, 4, 5, ...occupied, activeWs])].sort((a, b) => a - b)
  const title = focused && windows[focused] ? windows[focused].title : ''
  const s = useSys.getState()
  const toggle = (p: Pop) => setPop((cur) => (cur === p ? null : p))
  const btop = () => { s.dispatch('exec', 'kitty -e btop'); s.markEvent('waybar-click') }

  return (
    <div ref={bar} className={`waybar wbs-${style} wbp-${pos} ${hidden ? 'bar-hidden' : ''}`}>
      <div className="wb-left">
        <button className="wb-mod wb-launch" title={`Applications (${mod}+R)`} onClick={() => s.setUi({ launcherOpen: !s.launcherOpen })}>
          <LayoutGrid size={15} />
        </button>
        <div className="wb-mod wb-ws">
          {wsList.map((n) => (
            <button key={n} className={`ws ${n === activeWs ? 'active' : ''} ${occupied.has(n) ? 'occupied' : ''}`} onClick={() => s.switchWs(n)} title={`Workspace ${n} (${mod}+${n % 10})`}>
              {n}
            </button>
          ))}
        </div>
        <button className="wb-mod wb-help" title="Command reference (F1)" onClick={() => s.dispatch('exec', 'archland-commands')}>
          <HelpCircle size={14} />
        </button>
        <button className="wb-mod wb-rice" title={`Change the look (${mod}+G)`} onClick={() => s.dispatch('exec', 'archland-rices')}>
          <Palette size={14} />
        </button>
        <button className="wb-mod wb-full" title={full ? 'Leave fullscreen (Esc)' : 'Fullscreen: every key goes to Arch (F11)'} onClick={toggleFullscreen}>
          {full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
        {title && <div className="wb-mod wb-title">{title}</div>}
      </div>

      <div className="wb-center">
        <button
          className="wb-mod wb-clock"
          onClick={() => setShowDate((v) => !v)}
          onContextMenu={(e) => { e.preventDefault(); toggle('cal') }}
          title="Click: show the date · Right-click: calendar"
        >
          {showDate
            ? now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
            : now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </button>
        {pop === 'cal' && <Calendar />}
      </div>

      <div className="wb-right">
        <button className="wb-mod wb-cpu" title="CPU usage · click: open btop" onClick={btop}><Cpu size={14} /> {Math.round(stats.cpu)}%</button>
        <button className="wb-mod wb-mem" title={`Memory: ${(stats.usedMb / 1024).toFixed(1)} of ${(stats.totalMb / 1024).toFixed(1)} GiB · click: open btop`} onClick={btop}>
          <MemoryStick size={14} /> {Math.round((stats.usedMb / stats.totalMb) * 100)}%
        </button>
        <div className="wb-anchor">
          <button className={`wb-mod wb-net ${net ? '' : 'is-off'}`} title="Network · click for details" onClick={() => toggle('net')}>
            {net ? <Wifi size={14} /> : <WifiOff size={14} />} {net ? 'ArchNet_5G' : 'offline'}
          </button>
          {pop === 'net' && <NetPopup online={!!net} />}
        </div>
        {bt && <div className="wb-mod wb-bt" title="Bluetooth is on (bluetoothctl)"><Bluetooth size={14} /></div>}
        <div className="wb-anchor">
          <button
            className={`wb-mod wb-vol ${muted ? 'is-off' : ''}`}
            title="Click: volume · Right-click: mute · Scroll: change"
            onClick={() => toggle('vol')}
            onContextMenu={(e) => { e.preventDefault(); s.setUi({ muted: !muted }) }}
            onWheel={(e) => s.setUi({ volume: Math.max(0, Math.min(100, volume + (e.deltaY < 0 ? 5 : -5))) })}
          >
            {muted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
            <span className="wb-num">{muted ? 'muted' : `${volume}%`}</span>
          </button>
          {pop === 'vol' && (
            <div className="wb-pop wb-pop-vol">
              <div className="pop-head">
                <span>Volume</span>
                <b>{muted ? 'muted' : `${volume}%`}</b>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                style={{ ['--fill' as string]: `${muted ? 0 : volume}%` }}
                className={muted ? 'muted' : ''}
                onChange={(e) => s.setUi({ volume: Number(e.target.value), muted: false })}
              />
              <button className="pop-btn" onClick={() => s.setUi({ muted: !muted })}>
                {muted ? <><Volume2 size={13} /> Unmute</> : <><VolumeX size={13} /> Mute</>}
              </button>
              <div className="pop-foot">Output: Built-in Audio (PipeWire)</div>
            </div>
          )}
        </div>
        <div className="wb-anchor">
          <button className="wb-mod wb-bat" title="Battery · click for details" onClick={() => toggle('bat')}><BatteryMedium size={15} /> 87%</button>
          {pop === 'bat' && (
            <div className="wb-pop">
              <div className="pop-head"><span>Battery</span><b>87%</b></div>
              <div className="pop-meter"><i style={{ width: '87%' }} /></div>
              <dl className="pop-dl">
                <dt>State</dt><dd>Discharging</dd>
                <dt>Time left</dt><dd>about 3 h 12 min</dd>
                <dt>Health</dt><dd>94%</dd>
              </dl>
              <div className="pop-foot">A simulated laptop battery. On real hardware, waybar reads it from /sys/class/power_supply.</div>
            </div>
          )}
        </div>
        <button className="wb-mod wb-power" title="Power menu" onClick={() => s.setUi({ powerOpen: true })}><Power size={14} /></button>
      </div>
    </div>
  )
}

function NetPopup({ online }: { online: boolean }) {
  const toggleNet = () => {
    const s = useSys.getState()
    const cur = s.services.NetworkManager ?? { enabled: true, active: true, since: Date.now() }
    s.setServices({ ...s.services, NetworkManager: { ...cur, active: !online, since: Date.now() } })
    s.markEvent(online ? 'net-off' : 'net-on')
  }
  return (
    <div className="wb-pop wb-pop-net">
      <div className="pop-head"><span>Wi-Fi</span><b className={online ? 'ok' : 'bad'}>{online ? 'connected' : 'disconnected'}</b></div>
      {online ? (
        <>
          <div className="net-row cur"><Wifi size={14} /> <span>ArchNet_5G</span><em>▂▄▆█</em></div>
          <dl className="pop-dl">
            <dt>Interface</dt><dd>wlan0</dd>
            <dt>IP address</dt><dd>192.168.1.42/24</dd>
            <dt>Gateway</dt><dd>192.168.1.1</dd>
          </dl>
          <div className="net-row"><Wifi size={14} /> <span>ArchNet_2G</span><em>▂▄▆_</em></div>
          <div className="net-row"><Wifi size={14} /> <span>Neighbour-WiFi</span><em>▂▄__</em></div>
        </>
      ) : (
        <p className="pop-p">NetworkManager is stopped, so ping, curl and pacman downloads fail. Reconnect here, or run <code>sudo systemctl start NetworkManager</code>.</p>
      )}
      <button className="pop-btn" onClick={toggleNet}>{online ? <><WifiOff size={13} /> Disconnect</> : <><Wifi size={13} /> Connect</>}</button>
      <div className="pop-foot">From a terminal: <code>nmcli device wifi list</code></div>
    </div>
  )
}

function Calendar() {
  const d = new Date()
  const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay()
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const cells = [...Array((first + 6) % 7).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <div className="wb-cal">
      <div className="cal-head">{d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
      <div className="cal-grid">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => <b key={x}>{x}</b>)}
        {cells.map((c, i) => <span key={i} className={c === d.getDate() ? 'today' : ''}>{c ?? ''}</span>)}
      </div>
    </div>
  )
}
