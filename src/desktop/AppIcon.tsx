import { Terminal, Folder, FileText, Settings, GraduationCap, Globe, Calculator, Activity, Lock, LogOut, Power, RotateCcw, Moon, Keyboard, BookOpen } from 'lucide-react'

const ICONS: Record<string, { Icon: any; color: string }> = {
  terminal: { Icon: Terminal, color: '#a6e3a1' },
  folder: { Icon: Folder, color: '#f9e2af' },
  'file-text': { Icon: FileText, color: '#89b4fa' },
  settings: { Icon: Settings, color: '#cba6f7' },
  'graduation-cap': { Icon: GraduationCap, color: '#f5c2e7' },
  globe: { Icon: Globe, color: '#fab387' },
  calculator: { Icon: Calculator, color: '#94e2d5' },
  activity: { Icon: Activity, color: '#f38ba8' },
  lock: { Icon: Lock, color: '#89b4fa' },
  logout: { Icon: LogOut, color: '#f9e2af' },
  power: { Icon: Power, color: '#f38ba8' },
  reboot: { Icon: RotateCcw, color: '#a6e3a1' },
  suspend: { Icon: Moon, color: '#cba6f7' },
  keyboard: { Icon: Keyboard, color: '#89b4fa' },
  'book-open': { Icon: BookOpen, color: '#89dceb' },
}

export function AppIcon({ name, size = 20 }: { name: string; size?: number }) {
  const i = ICONS[name] ?? ICONS.terminal
  return <i.Icon size={size} color={i.color} strokeWidth={1.8} />
}
