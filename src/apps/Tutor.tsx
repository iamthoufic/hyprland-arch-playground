import { useState } from 'react'
import { CheckCircle2, Circle, Copy } from 'lucide-react'
import { useSys, type Win } from '../lib/store'
import { MISSIONS, CHAPTERS } from './missions'

export function Tutor({ win }: { win: Win }) {
  void win
  const done = useSys((s) => s.missionsDone)
  const mod = useSys((s) => s.config.mainMod)
  const firstOpen = MISSIONS.find((m) => !done.includes(m.id))
  const [selId, setSelId] = useState<string>(firstOpen?.id ?? MISSIONS[0].id)
  const m = MISSIONS.find((x) => x.id === selId)!
  const pct = Math.round((done.length / MISSIONS.length) * 100)
  const fix = (t: string) => t.replace(/MOD\+/g, mod + '+')
  const idx = MISSIONS.indexOf(m)

  return (
    <div className="tutor">
      <div className="tu-side">
        <div className="tu-head">
          <div className="tu-title">Archland Tutor</div>
          <div className="tu-progress"><div style={{ width: pct + '%' }} /></div>
          <div className="tu-count">{done.length} / {MISSIONS.length} missions · {pct}%</div>
        </div>
        <div className="tu-list">
          {CHAPTERS.map((c) => (
            <div key={c}>
              <div className="tu-chapter">{c}</div>
              {MISSIONS.filter((x) => x.chapter === c).map((x) => (
                <button key={x.id} className={`tu-item ${x.id === selId ? 'sel' : ''} ${done.includes(x.id) ? 'done' : ''}`} onClick={() => setSelId(x.id)}>
                  {done.includes(x.id) ? <CheckCircle2 size={15} color="#a6e3a1" /> : <Circle size={15} color="#6c7086" />}
                  <span>{x.title}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="tu-main">
        <div className="tu-chap">{m.chapter} · mission {idx + 1}</div>
        <h2>{m.title} {done.includes(m.id) && <span className="tu-badge">completed</span>}</h2>
        <p className="tu-goal">{fix(m.goal)}</p>
        <div className="tu-steps">
          {m.steps.map((s, i) => {
            const isCmd = /^[a-z./~]/.test(s) && !/^(in |or |open |press |type |focus |notice|find |save|exit|come |careful|check|tip|do not|the |scroll|mod)/i.test(s) && !s.includes('MOD+')
            return (
              <div className="tu-step" key={i}>
                <span className="tu-n">{i + 1}</span>
                {isCmd ? (
                  <code className="tu-cmd">{s}<button title="Copy" onClick={() => navigator.clipboard?.writeText(s.split(/\s{2,}|\s→|\s\(/)[0])}><Copy size={12} /></button></code>
                ) : (
                  <span>{fix(s)}</span>
                )}
              </div>
            )
          })}
        </div>
        <div className="tu-why"><b>Why?</b> {m.why}</div>
        {m.windows && <div className="tu-win"><b>On Windows:</b> {m.windows}</div>}
        <div className="tu-status">
          {done.includes(m.id) ? <span className="ok">✔ Done! Pick the next mission.</span> : <span className="wait">⏳ Do it for real; this mission checks itself automatically.</span>}
        </div>
        <div className="tu-nav">
          <button disabled={idx === 0} onClick={() => setSelId(MISSIONS[idx - 1].id)}>← Previous</button>
          <button className="primary" onClick={() => useSys.getState().openApp('kitty')}>Open a terminal</button>
          <button disabled={idx === MISSIONS.length - 1} onClick={() => setSelId(MISSIONS[idx + 1].id)}>Next →</button>
        </div>
        <div className="tu-foot">Tip: commands can be pasted into kitty with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>, but typing them is how you learn.</div>
      </div>
    </div>
  )
}
