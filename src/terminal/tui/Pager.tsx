import { useLayoutEffect, useRef, useState } from 'react'
import { AnsiLine } from '../Terminal'
import { stripAnsi } from '../../lib/ansi'
import type { TuiProps } from './Tui'

export function Pager({ registerKeys, onExit, title, text }: TuiProps & { title: string; text: string }) {
  const lines = text.replace(/\n$/, '').split('\n')
  const [top, setTop] = useState(0)
  const [rows, setRows] = useState(20)
  const [searching, setSearching] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const area = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const ro = new ResizeObserver(() => setRows(Math.max(3, Math.floor(el.clientHeight / 19))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = Math.max(0, lines.length - rows)
  const go = (n: number) => setTop(Math.max(0, Math.min(max, n)))

  registerKeys((e) => {
    e.preventDefault()
    const k = e.key
    if (searching !== null) {
      if (k === 'Enter') {
        const q = searching.toLowerCase()
        setSearching(null)
        const idx = lines.findIndex((l, i) => i > top && stripAnsi(l).toLowerCase().includes(q))
        if (idx >= 0) { go(idx); setMsg('') } else setMsg('Pattern not found  (press RETURN)')
      } else if (k === 'Escape') setSearching(null)
      else if (k === 'Backspace') setSearching(searching.slice(0, -1))
      else if (k.length === 1) setSearching(searching + k)
      return
    }
    setMsg('')
    switch (k) {
      case 'q': case 'Q': case 'Escape': onExit(); return
      case 'ArrowDown': case 'j': case 'Enter': go(top + 1); return
      case 'ArrowUp': case 'k': case 'y': go(top - 1); return
      case ' ': case 'PageDown': case 'f': go(top + rows); return
      case 'PageUp': case 'b': go(top - rows); return
      case 'g': case 'Home': go(0); return
      case 'G': case 'End': go(max); return
      case '/': setSearching(''); return
      case 'h': setMsg('q quit · j/k or arrows scroll · space/b page · g/G top/bottom · / search'); return
    }
  })

  const atEnd = top >= max
  return (
    <div className="tui pager term-font">
      <div className="pager-body" ref={area}>
        {lines.slice(top, top + rows).map((l, i) => (
          <div className="tline" key={top + i}><AnsiLine text={l || ' '} /></div>
        ))}
      </div>
      <div className="pager-status">
        {searching !== null ? (
          <span>/{searching}<span className="tcursor blink"> </span></span>
        ) : (
          <span className="inv">{msg || ` ${title.includes('(') ? 'Manual page ' + title.toLowerCase() : title} line ${top + 1}${atEnd ? ' (END)' : ''} (press h for help or q to quit)`}</span>
        )}
      </div>
    </div>
  )
}
