import { useSys } from './store'

export const power = { mode: 'poweroff' as 'poweroff' | 'reboot' }

export function powerAction(kind: 'poweroff' | 'reboot') {
  power.mode = kind
  useSys.getState().markEvent(kind)
  useSys.setState({ stage: 'shutdown', windows: {}, trees: {}, focusOrder: [], focused: null, launcherOpen: false, powerOpen: false, cheatOpen: false, locked: false, activeWs: 1 })
}
