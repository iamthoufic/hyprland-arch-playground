import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, TerminalSquare, Copy, Check, ArrowRightLeft, AlertTriangle, Info } from 'lucide-react'
import { useSys } from '../lib/store'
import { REF, WIN_MAP, type RefEntry } from '../lib/commandRef'

/** Type a command into a terminal on the current workspace (opening one if needed). It is not run. */
export function typeInTerminal(text: string) {
  const s = useSys.getState()
  const kitty = [...s.focusOrder].reverse().find((id) => s.windows[id]?.app === 'kitty' && s.windows[id]?.ws === s.activeWs)
  if (kitty) {
    s.focusWindow(kitty)
    setTimeout(() => window.dispatchEvent(new CustomEvent('archland:prefill', { detail: { winId: kitty, text } })), 30)
  } else {
    s.openApp('kitty', { prefill: text })
  }
  s.markEvent('ref-try')
}

export function Commands({ focused }: { focused: boolean }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>(REF[0].id)
  const [tab, setTab] = useState<'ref' | 'win'>('ref')
  const search = useRef<HTMLInputElement>(null)
  const main = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (focused) search.current?.focus({ preventScroll: true })
  }, [focused])
  useEffect(() => {
    useSys.getState().markEvent('open:commands')
  }, [])

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return null
    const out: { cat: string; e: RefEntry; score: number }[] = []
    for (const c of REF) {
      for (const e of c.entries) {
        const name = e.name.toLowerCase()
        const hay = [e.desc, e.win ?? '', ...e.examples.flatMap((x) => [x.c, x.d])].join(' ').toLowerCase()
        const score = name === t ? 3 : name.includes(t) ? 2 : hay.includes(t) ? 1 : 0
        if (score) out.push({ cat: c.title, e, score })
      }
    }
    return out.sort((a, b) => b.score - a.score)
  }, [q])

  const current = REF.find((c) => c.id === cat)!

  return (
    <div className="cq"><div className="cref" onKeyDown={(e) => {
      if ((e.key === '/' && document.activeElement !== search.current) || (e.ctrlKey && e.key.toLowerCase() === 'f')) {
        e.preventDefault()
        search.current?.focus()
      }
    }}>
      <aside className="cref-side">
        <div className="cref-brand">Command Reference</div>
        <label className="cref-search">
          <Search size={14} />
          <input
            ref={search}
            value={q}
            placeholder="Search: copy, install, wifi…"
            onChange={(e) => { setQ(e.target.value); setTab('ref') }}
            onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ('') } }}
          />
        </label>
        <nav className="cref-nav">
          {REF.map((c) => (
            <button
              key={c.id}
              className={!results && tab === 'ref' && c.id === cat ? 'sel' : ''}
              onClick={() => { setCat(c.id); setQ(''); setTab('ref'); main.current?.scrollTo(0, 0) }}
            >
              <span>{c.title}</span>
              <em>{c.entries.length}</em>
            </button>
          ))}
          <button className={`cref-wintab ${tab === 'win' ? 'sel' : ''}`} onClick={() => { setTab('win'); setQ(''); main.current?.scrollTo(0, 0) }}>
            <span><ArrowRightLeft size={13} /> Windows → Linux</span>
          </button>
        </nav>
        <div className="cref-tip">
          In any terminal: <code>tldr grep</code> for quick examples, <code>man grep</code> for the full manual.
        </div>
      </aside>

      <div className="cref-main" ref={main}>
        {tab === 'win' ? (
          <WinTable />
        ) : results ? (
          <>
            <header className="cref-head">
              <h2>{results.length ? `${results.length} result${results.length > 1 ? 's' : ''}` : 'No matches'}</h2>
              <p>{results.length ? <>for “{q}”</> : <>Nothing matches “{q}”. Try a plain word like <i>copy</i>, <i>delete</i>, <i>install</i> or <i>network</i>.</>}</p>
            </header>
            {results.map(({ cat, e }) => <EntryCard key={cat + e.name} e={e} cat={cat} />)}
          </>
        ) : (
          <>
            <header className="cref-head">
              <h2>{current.title}</h2>
              <p>{current.blurb}</p>
            </header>
            {current.entries.map((e) => <EntryCard key={e.name} e={e} />)}
          </>
        )}
      </div>
    </div></div>
  )
}

function EntryCard({ e, cat }: { e: RefEntry; cat?: string }) {
  return (
    <section className="cref-card">
      <div className="cref-card-top">
        <code className="cref-name">{e.name}</code>
        {cat && <span className="cref-cat">{cat}</span>}
        {e.win && <span className="cref-win" title="Closest Windows equivalent">Windows: {e.win}</span>}
      </div>
      <p className="cref-desc">{e.desc}</p>
      {e.note && <p className="cref-note"><Info size={13} /> {e.note}</p>}
      {e.danger && <p className="cref-danger"><AlertTriangle size={13} /> Changes or deletes things. Read the command before you press Enter.</p>}
      {e.examples.length > 0 && (
        <div className="cref-ex">
          {e.examples.map((x) => <ExampleRow key={x.c} c={x.c} d={x.d} />)}
        </div>
      )}
    </section>
  )
}

function ExampleRow({ c, d }: { c: string; d: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="cref-row">
      <code className="cref-cmd">{c}</code>
      <span className="cref-d">{d}</span>
      <span className="cref-actions">
        <button title="Type it into a terminal (you press Enter)" onClick={() => typeInTerminal(c)}>
          <TerminalSquare size={13} /> Try
        </button>
        <button
          title="Copy"
          onClick={() => {
            navigator.clipboard?.writeText(c).catch(() => {})
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
      </span>
    </div>
  )
}

function WinTable() {
  return (
    <>
      <header className="cref-head">
        <h2>Windows → Linux</h2>
        <p>What you already know, and what to type here instead. Click a Linux command to try it.</p>
      </header>
      <table className="cref-table">
        <thead>
          <tr><th>On Windows</th><th>On Arch Linux</th><th>What it does</th></tr>
        </thead>
        <tbody>
          {WIN_MAP.map(([w, l, d]) => (
            <tr key={w}>
              <td><code>{w}</code></td>
              <td>
                {/^[a-z]/.test(l) && !l.includes('(') && !l.endsWith(' x') ? (
                  <button className="cref-link" onClick={() => typeInTerminal(l)}><code>{l}</code></button>
                ) : (
                  <code>{l}</code>
                )}
              </td>
              <td>{d}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
