// Headless shell used by keybind `exec` dispatchers (e.g. `exec, kitty`).
import { registerExecHandler, useSys } from '../lib/store'
import { stripAnsi } from '../lib/ansi'
import { Shell } from './shell'
import type { TermIO } from './types'

let errBuf = ''
const io: TermIO = {
  headless: true,
  write: (s) => (errBuf += s),
  readLine: async () => null,
  openTui: async () => {
    // TUIs need a terminal: run them inside a new kitty instead
  },
  clear: () => {},
  cols: () => 80,
  close: () => {},
}
const sh = new Shell(io)

const TUI_APPS = ['btop', 'htop', 'nano', 'vim', 'cmatrix', 'top']

registerExecHandler((cmd) => {
  const first = cmd.trim().split(/\s+/)[0]
  if (TUI_APPS.includes(first)) {
    useSys.getState().openApp('kitty', { cmd })
    return
  }
  errBuf = ''
  void sh.run(cmd).then((code) => {
    if (code !== 0 && errBuf.trim()) {
      useSys.getState().notify('exec failed', stripAnsi(errBuf).trim().split('\n').slice(0, 3).join('\n'), { app: 'Hyprland', urgency: 'critical' })
    }
  })
})
