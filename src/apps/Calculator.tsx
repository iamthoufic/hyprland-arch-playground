import { useEffect, useRef, useState } from 'react'

function evaluate(expr: string): string {
  const clean = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\^/g, '**').replace(/%/g, '/100')
  if (!/^[\d+\-*/().\s]*$/.test(clean.replace(/\*\*/g, '*'))) return 'Error'
  try {
    // eslint-disable-next-line no-new-func
    const v = Function(`"use strict"; return (${clean || 0})`)()
    if (typeof v !== 'number' || !Number.isFinite(v)) return 'Error'
    return String(Math.round(v * 1e10) / 1e10)
  } catch {
    return 'Error'
  }
}

export function Calculator({ focused }: { focused: boolean }) {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState('0')
  const [hist, setHist] = useState<string[]>([])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (focused) box.current?.focus({ preventScroll: true })
  }, [focused])

  const press = (k: string) => {
    if (k === 'C') { setExpr(''); setResult('0'); return }
    if (k === '⌫') { setExpr((e) => e.slice(0, -1)); return }
    if (k === '=') {
      const r = evaluate(expr)
      setHist((h) => [`${expr} = ${r}`, ...h].slice(0, 4))
      setResult(r)
      setExpr(r === 'Error' ? '' : r)
      return
    }
    setExpr((e) => e + k)
  }
  const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '=']
  return (
    <div
      className="calc"
      tabIndex={0}
      ref={box}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey) return
        const map: Record<string, string> = { Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', '*': '×', '/': '÷', '-': '−' }
        const k = map[e.key] ?? (/^[\d+().%^]$/.test(e.key) ? e.key : null)
        if (k) { e.preventDefault(); press(k) }
      }}
    >
      <div className="calc-hist">{hist.map((h, i) => <div key={i}>{h}</div>)}</div>
      <div className="calc-expr">{expr || ' '}</div>
      <div className="calc-res">{result}</div>
      <div className="calc-keys">
        {keys.map((k) => (
          <button key={k} className={`${/[÷×−+=]/.test(k) ? 'op' : ''} ${k === '=' ? 'eq' : ''} ${k === 'C' ? 'clr' : ''}`} onClick={() => press(k)}>{k}</button>
        ))}
      </div>
    </div>
  )
}
