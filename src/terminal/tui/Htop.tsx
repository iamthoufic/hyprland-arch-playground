import { useState } from 'react'
import { useSys } from '../../lib/store'
import { useLiveStats } from './Btop'
import type { TuiProps } from './Tui'

function Bar({ label, pct, text }: { label: string; pct: number; text: string }) {
  const w = 28
  const f = Math.round((pct / 100) * w)
  return (
    <div className="hbar">
      <span className="hlabel">{label}</span>[<span style={{ color: 'var(--green)' }}>{'|'.repeat(Math.min(f, Math.ceil(w * 0.5)))}</span>
      <span style={{ color: 'var(--red)' }}>{'|'.repeat(Math.max(0, f - Math.ceil(w * 0.5)))}</span>
      {' '.repeat(Math.max(0, w - f))}<span className="hval">{text}</span>]
    </div>
  )
}

export function Htop({ registerKeys, onExit }: TuiProps) {
  const { st, cores } = useLiveStats(1500)
  const [sel, setSel] = useState(0)
  const procs = [...st.procs].sort((a, b) => b.cpu - a.cpu)

  registerKeys((e) => {
    e.preventDefault()
    const k = e.key
    if (k === 'q' || k === 'F10' || k === 'Escape') onExit()
    else if (k === 'ArrowDown') setSel((s) => Math.min(procs.length - 1, s + 1))
    else if (k === 'ArrowUp') setSel((s) => Math.max(0, s - 1))
    else if (k === 'F9' || k === 'k') {
      const p = procs[sel]
      if (p) {
        useSys.getState().killPid(p.pid)
        if (p.name === 'Hyprland') useSys.getState().exitHyprland()
        useSys.getState().markEvent('kill')
      }
    }
  })

  return (
    <div className="tui htop term-font">
      <div className="hhead">
        <div>
          {cores.slice(0, 4).map((c, i) => <Bar key={i} label={String(i)} pct={c} text={c.toFixed(1) + '%'} />)}
          <Bar label="Mem" pct={(st.usedMb / st.totalMb) * 100} text={`${(st.usedMb / 1024).toFixed(2)}G/15.5G`} />
          <Bar label="Swp" pct={0} text="0K/4.00G" />
        </div>
        <div className="hinfo">
          <div>Tasks: <b>{procs.length}</b>, 214 thr; <b>1</b> running</div>
          <div>Load average: 0.{Math.round(st.cpu * 3)} 0.42 0.38</div>
          <div>Uptime: 00:47:12</div>
        </div>
      </div>
      <div className="hcols"><span>PID</span><span>USER</span><span>RES</span><span>CPU%</span><span>MEM%</span><span>Command</span></div>
      <div className="hlist">
        {procs.map((p, i) => (
          <div key={p.pid} className={`hrow ${i === sel ? 'sel' : ''}`} onClick={() => setSel(i)}>
            <span>{p.pid}</span><span>{p.user}</span><span>{p.rssMb}M</span><span>{p.cpu.toFixed(1)}</span><span>{p.mem.toFixed(1)}</span><span>{p.cmd}</span>
          </div>
        ))}
      </div>
      <div className="hkeys">
        {['Help', 'Setup', 'Search', 'Filter', 'Tree', 'SortBy', 'Nice -', 'Nice +', 'Kill', 'Quit'].map((l, i) => (
          <span key={l}><b>F{i + 1}</b>{l}</span>
        ))}
      </div>
    </div>
  )
}
