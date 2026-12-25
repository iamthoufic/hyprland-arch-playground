import { Terminal, Folder, FileText, Settings, GraduationCap, Globe, Calculator, Activity, Lock, LogOut, Power, RotateCcw, Moon, Keyboard, BookOpen, Palette } from 'lucide-react'

const ICONS: Record<string, { Icon: any; color: string }> = {
  terminal: { Icon: Terminal, color: 'var(--green)' },
  folder: { Icon: Folder, color: 'var(--yellow)' },
  'file-text': { Icon: FileText, color: 'var(--blue)' },
  settings: { Icon: Settings, color: 'var(--mauve)' },
  'graduation-cap': { Icon: GraduationCap, color: 'var(--pink)' },
  globe: { Icon: Globe, color: 'var(--peach)' },
  calculator: { Icon: Calculator, color: 'var(--teal)' },
  activity: { Icon: Activity, color: 'var(--red)' },
  lock: { Icon: Lock, color: 'var(--blue)' },
  logout: { Icon: LogOut, color: 'var(--yellow)' },
  power: { Icon: Power, color: 'var(--red)' },
  reboot: { Icon: RotateCcw, color: 'var(--green)' },
  suspend: { Icon: Moon, color: 'var(--mauve)' },
  palette: { Icon: Palette, color: 'var(--pink)' },
  keyboard: { Icon: Keyboard, color: 'var(--blue)' },
  'book-open': { Icon: BookOpen, color: 'var(--sapphire)' },
}

export function AppIcon({ name, size = 20 }: { name: string; size?: number }) {
  const i = ICONS[name] ?? ICONS.terminal
  return <i.Icon size={size} color={i.color} strokeWidth={1.8} />
}
