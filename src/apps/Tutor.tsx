import { Fragment, useState, type ReactNode } from 'react'
import { CheckCircle2, Circle, Copy, BookOpen, TerminalSquare } from 'lucide-react'
import { useSys, type Win } from '../lib/store'
import { MISSIONS, CHAPTERS } from './missions'
import { typeInTerminal } from './Commands'

const KEY = '(?:ALT|SUPER|CTRL|SHIFT|Ctrl|Shift|Alt|Super)'
const COMBO = new RegExp(`(${KEY}(?:\\s*\\+\\s*(?:${KEY}|[A-Z0-9]\\b|F\\d{1,2}|Enter|Esc|Tab|Space|←|→|↑|↓|/|SLASH|RETURN|[0-9]))+|\`[^\`]+\`)`, 'g')

/** Render keyboard combos as keycaps and `backticks` as inline code. */
function Rich({ text }: { text: string }) {
  const parts = text.split(COMBO)
  const out: ReactNode[] = parts.map((p, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>
    if (p.startsWith('`')) return <code key={i} className="tu-inline">{p.slice(1, -1)}</code>
    const keys = p.split(/\s*\+\s*/)
    return (
      <span key={i} className="tu-combo">
        {keys.map((k, j) => <Fragment key={j}>{j > 0 && <span className="tu-plus">+</span>}<kbd>{k}</kbd></Fragment>)}
      </span>
    )
  })
  return <>{out}</>
}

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
    <div className="cq"><div className="tutor">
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
                  {done.includes(x.id) ? <CheckCircle2 size={15} color="var(--green)" /> : <Circle size={15} color="var(--overlay0)" />}
                  <span>{x.title}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="tu-main">
        <div className="tu-body">
        <div className="tu-chap">{m.chapter} <span>·</span> Mission {idx + 1} of {MISSIONS.length}</div>
        <h2>{m.title} {done.includes(m.id) && <span className="tu-badge">completed</span>}</h2>
        <p className="tu-goal"><Rich text={fix(m.goal)} /></p>
        <div className="tu-label">Steps</div>
        <div className="tu-steps">
          {m.steps.map((s, i) => {
            const isCmd = /^[a-z./~]/.test(s) && !/^(in |or |open |press |type |focus |notice|find |save|exit|come |careful|check|tip|do not|the |scroll|mod)/i.test(s) && !s.includes('MOD+')
            return (
              <div className="tu-step" key={i}>
                <span className="tu-n">{i + 1}</span>
                {isCmd ? (
                  <span className="tu-cmdwrap">
                    <code className="tu-cmd">{s.split(/\s{2,}|\s→|\s\(/)[0]}</code>
                    {s.split(/\s{2,}|\s→|\s\(/)[0] !== s && <span className="tu-cmdnote">{s.slice(s.split(/\s{2,}|\s→|\s\(/)[0].length).replace(/^\s*→?\s*/, '')}</span>}
                    <button className="tu-mini" title="Type it into a terminal" onClick={() => typeInTerminal(s.split(/\s{2,}|\s→|\s\(/)[0])}><TerminalSquare size={12} /> Try</button>
                    <button className="tu-mini" title="Copy" onClick={() => navigator.clipboard?.writeText(s.split(/\s{2,}|\s→|\s\(/)[0])}><Copy size={12} /></button>
                  </span>
                ) : (
                  <span className="tu-text"><Rich text={fix(s)} /></span>
                )}
              </div>
            )
          })}
        </div>
        <div className="tu-why"><b>Why it matters</b><p><Rich text={fix(m.why)} /></p></div>
        {m.windows && <div className="tu-win"><b>Coming from Windows</b><p><Rich text={fix(m.windows)} /></p></div>}
        <div className="tu-status">
          {done.includes(m.id) ? <span className="ok"><CheckCircle2 size={15} /> Done. On to the next one.</span> : <span className="wait"><span className="tu-pulse" /> Waiting for you to do it. This mission checks itself.</span>}
        </div>
        <div className="tu-nav">
          <button disabled={idx === 0} onClick={() => setSelId(MISSIONS[idx - 1].id)}>← Previous</button>
          <button className="primary" onClick={() => useSys.getState().openApp('kitty')}>Open a terminal</button>
          <button disabled={idx === MISSIONS.length - 1} onClick={() => setSelId(MISSIONS[idx + 1].id)}>Next →</button>
        </div>
        <div className="tu-foot">
          <button className="tu-link" onClick={() => useSys.getState().openApp('commands')}><BookOpen size={13} /> Stuck? Open the command reference</button>
          <span>or press <kbd>F1</kbd> anytime</span>
        </div>
        </div>
      </div>
    </div></div>
  )
}
