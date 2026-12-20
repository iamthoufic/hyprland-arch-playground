import { useEffect, useRef, useState } from 'react'
import type { TuiProps } from './Tui'

export function Matrix({ registerKeys, onExit }: TuiProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  registerKeys((e) => {
    e.preventDefault()
    onExit()
  })
  useEffect(() => {
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    const size = 15
    let drops: number[] = []
    const resize = () => {
      c.width = c.clientWidth
      c.height = c.clientHeight
      drops = Array.from({ length: Math.ceil(c.width / size) }, () => Math.random() * -40)
    }
    resize()
    const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789ABCDEF$#@%&'
    const t = setInterval(() => {
      ctx.fillStyle = 'rgba(0,0,0,0.12)'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.font = `${size}px JetBrains Mono, monospace`
      drops.forEach((y, i) => {
        const ch = chars[Math.floor(Math.random() * chars.length)]
        ctx.fillStyle = Math.random() > 0.96 ? '#e6ffe6' : '#33ff66'
        ctx.fillText(ch, i * size, y * size)
        drops[i] = y * size > c.height && Math.random() > 0.97 ? 0 : y + 1
      })
    }, 50)
    window.addEventListener('resize', resize)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', resize)
    }
  }, [])
  return (
    <div className="tui matrix">
      <canvas ref={canvas} />
      <div className="matrix-hint">press any key to exit</div>
    </div>
  )
}

const TRAIN = [
  '      ====        ________                ___________ ',
  '  _D _|  |_______/        \\__I_I_____===__|_________| ',
  '   |(_)---  |   H\\________/ |   |        =|___ ___|   ',
  '   /     |  |   H  |  |     |   |         ||_| |_||   ',
  '  |      |  |   H  |__--------------------| [___] |   ',
  '  | ________|___H__/__|_____/[][]~\\_______|       |   ',
  '  |/ |   |-----------I_____I [][] []  D   |=======|__ ',
  '__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ',
  ' |/-=|___|=    ||    ||    ||    |_____/~\\___/        ',
  '  \\_/      \\O=====O=====O=====O_/      \\_/            ',
]

/** sl: the train ignores Ctrl+C, exactly like the real one. */
export function Train({ registerKeys, onExit, cols }: TuiProps) {
  const width = cols()
  const [x, setX] = useState(width)
  registerKeys((e) => e.preventDefault())
  useEffect(() => {
    const t = setInterval(() => setX((v) => v - 1), 40)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (x < -TRAIN[0].length - 2) onExit()
  }, [x, onExit])
  return (
    <div className="tui sl term-font">
      <div className="sl-track">
        {TRAIN.map((l, i) => {
          const pad = Math.max(0, x)
          const cut = Math.max(0, -x)
          return <div className="tline" key={i}>{' '.repeat(pad) + l.slice(cut)}</div>
        })}
      </div>
    </div>
  )
}
