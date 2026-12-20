import { useEffect, useState } from 'react'
import { useSys } from './store'

// Fullscreen "capture mode": with the Keyboard Lock API (Chrome, Edge, Opera) every key,
// including the Windows key, Alt+Tab, Alt+F4, Ctrl+W and Ctrl+T, goes to the sandbox.
// Escape is left out of the lock by default, so pressing it leaves fullscreen and gives
// the keyboard back to Windows. With "hold Esc" on, Esc reaches the sandbox (vim!) and
// the browser asks you to press and hold Esc to leave instead.

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => 'Key' + c)
const DIGITS = '0123456789'.split('').map((d) => 'Digit' + d)
const FKEYS = Array.from({ length: 12 }, (_, i) => 'F' + (i + 1))
const NUMPAD = [...'0123456789'.split('').map((d) => 'Numpad' + d), 'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal', 'NumpadEnter']
const OTHER = [
  'MetaLeft', 'MetaRight', 'AltLeft', 'AltRight', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight',
  'Tab', 'Space', 'Enter', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'CapsLock', 'ContextMenu', 'PrintScreen',
  'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Backquote', 'Comma', 'Period', 'Slash', 'IntlBackslash',
]
const ALL_BUT_ESC = [...LETTERS, ...DIGITS, ...FKEYS, ...NUMPAD, ...OTHER]

type KeyboardApi = { lock: (codes?: string[]) => Promise<void>; unlock: () => void }
const kb = (): KeyboardApi | undefined => (navigator as unknown as { keyboard?: KeyboardApi }).keyboard

export const canLockKeys = () => typeof kb()?.lock === 'function'
export const canFullscreen = () => !!document.documentElement.requestFullscreen

let locked = false
/** True while fullscreen and the keyboard lock is active. */
export const keysCaptured = () => locked && !!document.fullscreenElement

export async function enterFullscreen() {
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      useSys.getState().notify('Fullscreen blocked', 'Your browser refused fullscreen. Try the ⛶ button in the bar.', { urgency: 'critical' })
      return
    }
  }
  await relock()
}

/** (Re)apply the keyboard lock, e.g. after the hold-Esc setting changes. */
export async function relock() {
  if (!document.fullscreenElement || !canLockKeys()) return
  try {
    await kb()!.lock(useSys.getState().holdEsc ? undefined : ALL_BUT_ESC)
    locked = true
  } catch {
    locked = false
  }
}

export function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}
export function toggleFullscreen() {
  if (document.fullscreenElement) exitFullscreen()
  else void enterFullscreen()
}

document.addEventListener('fullscreenchange', () => {
  const s = useSys.getState()
  if (document.fullscreenElement) {
    s.markEvent('fullscreen')
    // give the lock a moment: enterFullscreen() applies it right after this event
    setTimeout(() => {
      const st = useSys.getState()
      if (keysCaptured()) {
        st.notify(
          'Keyboard captured',
          st.holdEsc
            ? 'Every key now goes to Arch, including the Windows key and Alt+Tab. Press and hold Esc to leave fullscreen.'
            : 'Every key now goes to Arch, including the Windows key (works as SUPER) and Alt+Tab. Press Esc to leave fullscreen.',
          { app: 'archland', timeout: 7000 },
        )
      } else {
        st.notify(
          'Fullscreen',
          "This browser can't capture system shortcuts (Windows key, Alt+Tab). Chrome or Edge can. Press Esc to leave fullscreen.",
          { app: 'archland', timeout: 8000 },
        )
      }
    }, 250)
  } else {
    locked = false
    kb()?.unlock?.()
    s.notify('Keyboard released', 'Windows shortcuts work normally again. Press F11 or the ⛶ button to capture the keyboard again.', { app: 'archland', timeout: 5000 })
  }
})

export function useFullscreen() {
  const [on, setOn] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const f = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  return on
}

// Browser shortcuts that would close or navigate away from the sandbox.
// Keyboard Lock delivers them to the page; preventing the default keeps the browser out of it.
export function isBrowserShortcut(e: KeyboardEvent) {
  const k = e.key.toLowerCase()
  if (e.metaKey) return true
  if (['F1', 'F3', 'F5', 'F6', 'F7', 'F10', 'F11', 'F12'].includes(e.key)) return true
  if (e.altKey && ['arrowleft', 'arrowright', 'home', 'f4', 'd', 'e', 'f', 'tab', ' '].includes(k)) return true
  if (e.ctrlKey && !e.altKey) {
    if (e.shiftKey) return ['t', 'n', 'w', 'q', 'i', 'j', 'delete', 'b', 'o', 'tab'].includes(k)
    // keep c / v / x / a so copy, paste and the terminal's own Ctrl keys still work
    return ['w', 't', 'n', 'r', 'l', 'd', 'f', 'p', 's', 'o', 'h', 'j', 'g', 'e', 'b', 'q', 'u', 'k', 'tab', 'pageup', 'pagedown', '+', '-', '=', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(k)
  }
  return false
}
