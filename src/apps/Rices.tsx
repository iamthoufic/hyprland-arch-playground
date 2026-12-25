import { useMemo, useState } from 'react'
import { Check, Copy, ExternalLink, Shuffle, Undo2, FileCode } from 'lucide-react'
import { useSys, vfs, confPath } from '../lib/store'
import { wallpaperCss, wallpaperNames } from '../lib/hyprconf'
import { RICES, THEMES, FAMOUS, BARS, themeById, type Rice } from '../lib/themes'
import { applyRice, undoRice, canUndo, currentRice, exportRice, editConf, themeEdits } from '../lib/rice'

type Tab = 'rices' | 'mix' | 'famous'

/** A miniature desktop drawn from the preset itself, so previews can't drift from the result. */
function Preview({ r }: { r: Rice }) {
  const t = themeById(r.theme)
  const bg = useMemo(() => wallpaperCss(r.wall, r.theme), [r])
  const gap = r.gaps_out * 0.32, inner = r.gaps_in * 0.5
  const win = (active: boolean): React.CSSProperties => ({
    background: `color-mix(in srgb, ${t.p.base} ${active ? 94 : r.inactive * 90}%, transparent)`,
    borderRadius: r.rounding * 0.45,
    border: `${r.border ? Math.max(1, r.border * 0.6) : 0}px solid ${active ? t.accent[0] : t.p.surface1}`,
  })
  const line = (w: number, c: string) => <i style={{ width: `${w}%`, background: c }} />
  const chip = (w: number, c: string) => <span style={{ width: w, background: c }} />
  const barBg = r.bar === 'solid' ? t.p.mantle : 'transparent'
  return (
    <div className="rp" style={{ background: bg, flexDirection: r.pos === 'top' ? 'column' : 'column-reverse' }} aria-hidden="true">
      <div className={`rp-bar rp-${r.bar}`} style={{ background: barBg, ['--chip' as string]: t.p.base }}>
        <div>{chip(20, t.accent[0])}{chip(5, t.p.overlay0)}{chip(5, t.p.overlay0)}</div>
        <div>{chip(16, t.p.text)}</div>
        <div>{chip(8, t.p.blue)}{chip(8, t.p.peach)}{chip(8, t.p.green)}</div>
      </div>
      <div className="rp-wins" style={{ padding: gap, gap: inner * 2 }}>
        <div className="rp-win" style={win(true)}>
          {line(46, t.p.green)}{line(70, t.p.text)}{line(58, t.p.blue)}{line(34, t.p.mauve)}{line(62, t.p.overlay1)}
        </div>
        <div className="rp-col" style={{ gap: inner * 2 }}>
          <div className="rp-win" style={win(false)}>{line(60, t.p.yellow)}{line(80, t.p.overlay1)}</div>
          <div className="rp-win" style={win(false)}>{line(40, t.p.red)}{line(66, t.p.overlay1)}</div>
        </div>
      </div>
    </div>
  )
}

export function Rices() {
  useSys((s) => s.fsVersion)
  const config = useSys((s) => s.config)
  const [tab, setTab] = useState<Tab>('rices')
  const [copied, setCopied] = useState('')
  let cur: Rice | undefined
  try { cur = currentRice(vfs.read(confPath())) } catch { /* conf deleted */ }

  const run = (fn: () => void) => {
    try { fn() } catch {
      useSys.getState().notify('Rice Gallery', '~/.config/hypr/hyprland.conf is missing, so there is nothing to edit.', { urgency: 'critical' })
    }
  }
  const pick = (id: string) => {
    const r = RICES.find((x) => x.id === id)!
    run(() => applyRice(r))
  }
  const copy = (r: Rice) => {
    navigator.clipboard?.writeText(exportRice(r)).then(() => {
      setCopied(r.id)
      setTimeout(() => setCopied(''), 1500)
    }).catch(() => useSys.getState().notify('Copy failed', `Your browser blocked the clipboard. Run: rice export ${r.id}`))
  }
  const misc = (k: string, v: string) => run(() => editConf([[['misc'], k, v]]))

  return (
    <div className="cq">
      <div className="rices">
        <header className="ri-head">
          <div>
            <h2>Rice Gallery</h2>
            <p>“Ricing” means customising how your desktop looks. Pick one and the whole desktop changes.</p>
          </div>
          <div className="ri-tools">
            <button className="btn" onClick={() => { const o = RICES.filter((r) => r.id !== cur?.id); pick(o[Math.floor(Math.random() * o.length)].id) }}><Shuffle size={14} /> Surprise me</button>
            <button className="btn" disabled={!canUndo()} onClick={() => run(() => void undoRice())}><Undo2 size={14} /> Undo</button>
          </div>
        </header>
        <div className="seg ri-tabs">
          {([['rices', 'Ready-made'], ['mix', 'Mix your own'], ['famous', 'Famous setups']] as [Tab, string][]).map(([id, n]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{n}</button>
          ))}
        </div>

        {tab === 'rices' && (
          <div className="ri-grid">
            {RICES.map((r) => (
              <article key={r.id} className={`ri-card ${cur?.id === r.id ? 'on' : ''}`}>
                <button className="ri-pick" onClick={() => pick(r.id)} aria-label={`Apply ${r.name}`}><Preview r={r} /></button>
                <div className="ri-body">
                  <div className="ri-name">{r.name} <span>{themeById(r.theme).name}</span></div>
                  <p>{r.blurb}</p>
                  <div className="ri-row">
                    {cur?.id === r.id
                      ? <span className="ri-on"><Check size={14} /> In use</span>
                      : <button className="btn primary" onClick={() => pick(r.id)}>Apply</button>}
                    <button className="btn" title="Copy a config you can use on a real Hyprland machine" onClick={() => copy(r)}>
                      {copied === r.id ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy config</>}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === 'mix' && (
          <div className="ri-mix">
            <h3>Colours</h3>
            <div className="ri-pals">
              {THEMES.map((t) => (
                <button key={t.id} className={config.theme === t.id ? 'on' : ''} onClick={() => run(() => editConf(themeEdits(t.id)))}>
                  <span className="ri-sw" style={{ background: t.p.base }}>
                    {[t.accent[0], t.accent[1], t.p.red, t.p.yellow, t.p.green, t.p.blue].map((c, i) => <i key={i} style={{ background: c }} />)}
                  </span>
                  {t.name}
                </button>
              ))}
            </div>
            <h3>Bar</h3>
            <div className="ri-segs">
              <div className="seg">{BARS.map((b) => <button key={b} className={config.bar === b ? 'on' : ''} onClick={() => misc('bar', b)}>{b}</button>)}</div>
              <div className="seg">{(['top', 'bottom'] as const).map((b) => <button key={b} className={config.barPos === b ? 'on' : ''} onClick={() => misc('bar_position', b)}>{b}</button>)}</div>
            </div>
            <h3>Wallpaper</h3>
            <WallpaperPicker />
            <p className="ri-note">Gaps, borders, rounding and blur are in <button className="tu-link" onClick={() => useSys.getState().openApp('settings')}>Settings</button>.</p>
          </div>
        )}

        {tab === 'famous' && (
          <div className="ri-famous">
            <p className="ri-note">These are the setups people install on real machines. They are full programs, so they can't run in a browser. Read about them here, and try one of our own presets with a loosely similar mood.</p>
            {FAMOUS.map((f) => {
              const like = RICES.find((r) => r.id === f.like)!
              return (
                <article key={f.repo} className="ri-fam">
                  <div>
                    <div className="ri-name">{f.name} <span>★ {f.stars}</span></div>
                    <p>{f.what}</p>
                  </div>
                  <div className="ri-row">
                    <a className="btn" href={`https://github.com/${f.repo}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> GitHub</a>
                    <button className="btn" onClick={() => pick(like.id)}>Try {like.name}</button>
                  </div>
                </article>
              )
            })}
            <p className="ri-note">Star counts are from December 2026. Before installing dotfiles on a real machine, back up <code>~/.config</code> and read the install script: it runs with your permissions.</p>
          </div>
        )}

        <footer className="ri-foot">
          <button className="tu-link" onClick={() => useSys.getState().openApp('mousepad', { path: confPath() })}><FileCode size={13} /> See what changed in hyprland.conf</button>
          <span>In a terminal: <code>rice list</code></span>
        </footer>
      </div>
    </div>
  )
}

export function WallpaperPicker() {
  const wall = useSys((s) => s.config.wallpaper)
  const theme = useSys((s) => s.config.theme)
  const items = useMemo(() => wallpaperNames().map((name, i) => ({ name, n: i + 1, css: wallpaperCss(i + 1, theme) })), [theme])
  return (
    <div className="walls">
      {items.map((w) => (
        <button key={w.name} className={`wall ${wall === w.n ? 'on' : ''}`} onClick={() => editConf([[['misc'], 'wallpaper', `${w.n}`]])}>
          <div className="wall-prev" style={{ background: w.css }} />
          <span>{w.name}{w.n > 6 && <em> · follows theme</em>}</span>
        </button>
      ))}
    </div>
  )
}
