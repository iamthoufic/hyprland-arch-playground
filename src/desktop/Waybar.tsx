import { useEffect, useState } from 'react'
import { Cpu, MemoryStick, Wifi, WifiOff, Volume2, VolumeX, BatteryMedium, Power, Bluetooth, LayoutGrid } from 'lucide-react'
import { useSys } from '../lib/store'
import { systemStats } from '../lib/processes'

export const BAR_RESERVED = 42

export function Waybar({ hidden }: { hidden: boolean }) {
  const windows = useSys((s) => s.windows)
  const activeWs = useSys((s) => s.activeWs)
  const focused = useSys((s) => s.focused)
  const volume = useSys((s) => s.volume)
  const muted = useSys((s) => s.muted)
  const net = useSys((s) => s.services.NetworkManager?.active)
  const bt = useSys((s) => s.services.bluetooth?.active)
  const [now, setNow] = useState(new Date())
  const [stats, setStats] = useState(systemStats)
  const [showDate, setShowDate] = useState(false)
  const [volOpen, setVolOpen] = useState(false)
  const [calOpen, setCalOpen] = useState(false)

  useEffect(() => {
    const t = setInterval(() => {
      setNow(new Date())
      setStats(systemStats())
    }, 2000)
    return () => clearInterval(t)
  }, [])

  const occupied = new Set(Object.values(windows).map((w) => w.ws))
  const wsList = [...new Set([1, 2, 3, 4, 5, ...occupied, activeWs])].sort((a, b) => a - b)
  const title = focused && windows[focused] ? windows[focused].title : ''
  const s = useSys.getState()

  return (
    <div className={`waybar ${hidden ? 'bar-hidden' : ''}`}>
      <div className="wb-left">
        <button className="wb-mod wb-launch" title="Applications (wofi)" onClick={() => s.setUi({ launcherOpen: !s.launcherOpen })}>
          <LayoutGrid size={15} />
        </button>
        <div className="wb-mod wb-ws">
          {wsList.map((n) => (
            <button key={n} className={`ws ${n === activeWs ? 'active' : ''} ${occupied.has(n) ? 'occupied' : ''}`} onClick={() => s.switchWs(n)} title={`Workspace ${n}`}>
              {n === 10 ? '10' : n}
            </button>
          ))}
        </div>
        {title && <div className="wb-mod wb-title">{title}</div>}
      </div>
      <div className="wb-center">
        <button className="wb-mod wb-clock" onClick={() => setShowDate((v) => !v)} onContextMenu={(e) => { e.preventDefault(); setCalOpen((v) => !v) }} title="Click: toggle date · Right-click: calendar">
          {showDate
            ? now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
            : now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </button>
        {calOpen && <Calendar onClose={() => setCalOpen(false)} />}
      </div>
      <div className="wb-right">
        <div className="wb-mod wb-cpu" title="CPU usage"><Cpu size={14} /> {Math.round(stats.cpu)}%</div>
        <div className="wb-mod wb-mem" title="Memory used"><MemoryStick size={14} /> {Math.round((stats.usedMb / stats.totalMb) * 100)}%</div>
        <div className={`wb-mod wb-net ${net ? '' : 'off'}`} title={net ? 'wlan0: ArchNet_5G (192.168.1.42)' : 'Disconnected (NetworkManager stopped)'}>
          {net ? <Wifi size={14} /> : <WifiOff size={14} />} {net ? 'ArchNet_5G' : 'offline'}
        </div>
        {bt && <div className="wb-mod" title="Bluetooth on"><Bluetooth size={14} /></div>}
        <div className="wb-vol-wrap">
          <button
            className={`wb-mod wb-vol ${muted ? 'off' : ''}`}
            title="Click: volume · Right-click: mute · Scroll: change"
            onClick={() => setVolOpen((v) => !v)}
            onContextMenu={(e) => { e.preventDefault(); s.setUi({ muted: !muted }) }}
            onWheel={(e) => s.setUi({ volume: Math.max(0, Math.min(100, volume + (e.deltaY < 0 ? 5 : -5))) })}
          >
            {muted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />} {muted ? 'muted' : `${volume}%`}
          </button>
          {volOpen && (
            <div className="wb-pop">
              <input type="range" min={0} max={100} value={volume} onChange={(e) => s.setUi({ volume: Number(e.target.value), muted: false })} />
              <button onClick={() => s.setUi({ muted: !muted })}>{muted ? 'Unmute' : 'Mute'}</button>
            </div>
          )}
        </div>
        <div className="wb-mod wb-bat" title="Battery: discharging, 3h 12m left"><BatteryMedium size={15} /> 87%</div>
        <button className="wb-mod wb-power" title="Power menu" onClick={() => s.setUi({ powerOpen: true })}><Power size={14} /></button>
      </div>
    </div>
  )
}

function Calendar({ onClose }: { onClose: () => void }) {
  const d = new Date()
  const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay()
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const cells = [...Array((first + 6) % 7).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <div className="wb-cal" onMouseLeave={onClose}>
      <div className="cal-head">{d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
      <div className="cal-grid">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => <b key={x}>{x}</b>)}
        {cells.map((c, i) => <span key={i} className={c === d.getDate() ? 'today' : ''}>{c ?? ''}</span>)}
      </div>
    </div>
  )
}
