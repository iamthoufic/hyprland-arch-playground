import { useEffect, useRef, useState } from 'react'
import { systemStats, type Proc } from '../../lib/processes'
import { useSys } from '../../lib/store'
import type { TuiProps } from './Tui'

const BLOCKS = ' ▁▂▃▄▅▆▇█'
function gradient(p: number) {
  return p < 33 ? 'var(--green)' : p < 66 ? 'var(--yellow)' : 'var(--red)'
}

function Meter({ pct, width = 20 }: { pct: number; width?: number }) {
  const filled = Math.round((pct / 100) * width)
  return (
    <span className="meter">
      {Array.from({ length: width }).map((_, i) => (
        <span key={i} style={{ color: i < filled ? gradient((i / width) * 100) : 'var(--surface1)' }}>{i < filled ? '■' : '■'}</span>
      ))}
    </span>
  )
}

export function useLiveStats(interval = 1000) {
  const [st, setSt] = useState(systemStats)
  const hist = useRef<number[]>(Array.from({ length: 80 }, () => 4 + Math.random() * 8))
  const cores = useRef<number[]>(Array.from({ length: 16 }, () => Math.random() * 10))
  useEffect(() => {
    const t = setInterval(() => {
      const s = systemStats()
      hist.current = [...hist.current.slice(1), s.cpu]
      cores.current = cores.current.map((c) => Math.max(0, Math.min(100, s.cpu + (Math.random() - 0.5) * 18 + (c - s.cpu) * 0.3)))
      setSt(s)
    }, interval)
    return () => clearInterval(t)
  }, [interval])
  return { st, hist: hist.current, cores: cores.current }
}

export function Btop({ registerKeys, onExit }: TuiProps) {
  const { st, hist, cores } = useLiveStats()
  const [sel, setSel] = useState(0)
  const [confirm, setConfirm] = useState<Proc | null>(null)
  const [sortCpu, setSortCpu] = useState(true)
  const procs = [...st.procs].sort((a, b) => (sortCpu ? b.cpu - a.cpu : b.rssMb - a.rssMb))
  const selected = procs[Math.min(sel, procs.length - 1)]
  const net = useRef({ up: 0, down: 0 })
  net.current = { up: Math.random() * 40, down: Math.random() * 420 + (procs.some((p) => p.cmd === 'firefox') ? 900 : 0) }

  registerKeys((e) => {
    e.preventDefault()
    const k = e.key
    if (confirm) {
      if (k === 'y' || k === 'Enter') {
        useSys.getState().killPid(confirm.pid)
        if (confirm.name === 'Hyprland') useSys.getState().exitHyprland()
        if (confirm.name === 'waybar') useSys.getState().setUi({ waybar: false })
        useSys.getState().markEvent('kill')
      }
      setConfirm(null)
      return
    }
    if (k === 'q' || k === 'Escape' || (e.ctrlKey && k === 'c')) onExit()
    else if (k === 'ArrowDown' || k === 'j') setSel((s) => Math.min(procs.length - 1, s + 1))
    else if (k === 'ArrowUp') setSel((s) => Math.max(0, s - 1))
    else if (k === 'k' || k === 't' || k === 'Delete') selected && setConfirm(selected)
    else if (k === 's') setSortCpu((v) => !v)
  })

  const memPct = (st.usedMb / st.totalMb) * 100
  return (
    <div className="tui btop term-font">
      <div className="bbox cpu">
        <div className="btitle"><span className="bnum">¹</span>cpu <span className="bdim">{new Date().toTimeString().slice(0, 8)}</span><span className="bright">BAT▲ 87%</span></div>
        <div className="cpu-inner">
          <div className="graph">
            {hist.map((v, i) => (
              <i key={i} style={{ height: `${Math.max(2, Math.min(100, v * 2.2))}%`, background: `linear-gradient(to top, var(--green), ${gradient(v * 2.2)})` }} />
            ))}
          </div>
          <div className="cores">
            <div className="core-head">i7-12700H <span className="bdim">{(2.4 + st.cpu / 60).toFixed(1)} GHz</span></div>
            <div className="core">CPU <Meter pct={st.cpu} width={10} /> {String(Math.round(st.cpu)).padStart(3)}%</div>
            {cores.slice(0, 8).map((c, i) => (
              <div className="core" key={i}>C{i} <Meter pct={c} width={6} /> {String(Math.round(c)).padStart(3)}% <span className="bdim">C{i + 8}</span> <Meter pct={cores[i + 8]} width={6} /> {String(Math.round(cores[i + 8])).padStart(3)}%</div>
            ))}
            <div className="core bdim">Load avg: 0.{Math.round(st.cpu * 3)} 0.42 0.38</div>
          </div>
        </div>
      </div>
      <div className="brow">
        <div className="bcol">
          <div className="bbox mem">
            <div className="btitle"><span className="bnum">²</span>mem</div>
            <div>Total: <span className="bright">15.5 GiB</span></div>
            <div>Used: {(st.usedMb / 1024).toFixed(2)} GiB <Meter pct={memPct} width={14} /> {Math.round(memPct)}%</div>
            <div>Available: {((st.totalMb - st.usedMb) / 1024).toFixed(2)} GiB</div>
            <div>Cached: 2.32 GiB <Meter pct={15} width={14} /></div>
            <div className="btitle sub">disks</div>
            <div>root <span className="bdim">/</span> 61.1G / 468G <Meter pct={14} width={10} /> 14%</div>
            <div>boot <span className="bdim">/boot</span> 142M / 1G <Meter pct={14} width={10} /> 14%</div>
          </div>
          <div className="bbox net">
            <div className="btitle"><span className="bnum">³</span>net <span className="bdim">wlan0</span></div>
            <div>▼ Download: <span style={{ color: 'var(--green)' }}>{net.current.down.toFixed(1)} KiB/s</span></div>
            <div>▲ Upload: <span style={{ color: 'var(--pink)' }}>{net.current.up.toFixed(1)} KiB/s</span></div>
          </div>
        </div>
        <div className="bbox proc">
          <div className="btitle"><span className="bnum">⁴</span>proc <span className="bdim">sort: {sortCpu ? 'cpu' : 'mem'} (s)</span></div>
          <div className="phead"><span>Pid</span><span>Program</span><span>User</span><span>MemB</span><span>Cpu%</span></div>
          <div className="plist">
            {procs.map((p, i) => (
              <div key={p.pid} className={`prow ${i === sel ? 'sel' : ''}`} onClick={() => setSel(i)}>
                <span>{p.pid}</span>
                <span>{p.name}</span>
                <span>{p.user}</span>
                <span>{p.rssMb >= 1024 ? (p.rssMb / 1024).toFixed(1) + 'G' : p.rssMb + 'M'}</span>
                <span style={{ color: gradient(p.cpu * 8) }}>{p.cpu.toFixed(1)}</span>
              </div>
            ))}
          </div>
          <div className="bfoot">↑↓ select · <b>k</b> kill · <b>s</b> sort · <b>q</b> quit</div>
        </div>
      </div>
      {confirm && (
        <div className="bconfirm">
          <div className="btitle">Kill process?</div>
          <div>Send SIGTERM to <b>{confirm.name}</b> (pid {confirm.pid})?</div>
          <div className="bdim">[y] yes · any other key: no</div>
        </div>
      )}
    </div>
  )
}
