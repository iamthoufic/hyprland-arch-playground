import { useEffect } from 'react'
import { useSys, vfs } from '../lib/store'
import { HOME } from '../lib/fs'

type S = ReturnType<typeof useSys.getState>

export type Mission = {
  id: string
  chapter: string
  title: string
  goal: string
  steps: string[]
  why: string
  windows?: string // what you'd do on Windows
  check: (s: S) => boolean
}

const ev = (s: S, e: string) => !!s.events[e]
const fileHas = (p: string, re: RegExp) => {
  try { return re.test(vfs.read(p)) } catch { return false }
}

export const MISSIONS: Mission[] = [
  // ---------------- Hyprland basics
  { id: 'open-term', chapter: 'Hyprland basics', title: 'Open a terminal', goal: 'Open the kitty terminal with the keyboard.', steps: ['Press MOD+Q (or MOD+Enter)', 'MOD is ALT in this sandbox'], why: 'In a tiling window manager the keyboard is the main way to launch things. There is no Start menu.', windows: 'Like Win+R → cmd', check: (s) => ev(s, 'open:kitty') },
  { id: 'launcher', chapter: 'Hyprland basics', title: 'Use the app launcher', goal: 'Open wofi and launch any app from it.', steps: ['Press MOD+R', 'Type part of a name, e.g. "thu"', 'Press Enter'], why: 'wofi is the "Start menu" of many Hyprland setups: a searchable list of installed apps.', windows: 'Like pressing Win and typing', check: (s) => ev(s, 'launcher') },
  { id: 'tile', chapter: 'Hyprland basics', title: 'Tile three windows', goal: 'Have 3 windows open on one workspace and watch them tile.', steps: ['Open more terminals with MOD+Q', 'Notice: no overlaps. Hyprland splits the space automatically'], why: 'Dwindle tiling splits the focused window in two each time you open a new one.', check: (s) => { const c: Record<number, number> = {}; Object.values(s.windows).forEach((w) => (c[w.ws] = (c[w.ws] ?? 0) + 1)); return Object.values(c).some((n) => n >= 3) } },
  { id: 'focus', chapter: 'Hyprland basics', title: 'Move focus with the keyboard', goal: 'Change the focused window with MOD + arrow keys.', steps: ['Open two windows', 'Press MOD+← / MOD+→'], why: 'The coloured border shows which window gets your keystrokes. (Moving the mouse over a window also focuses it.)', check: (s) => ev(s, 'movefocus') },
  { id: 'swap', chapter: 'Hyprland basics', title: 'Swap two windows', goal: 'Swap window positions with MOD+SHIFT+arrow.', steps: ['Focus a window', 'Press MOD+SHIFT+→ (or ←)'], why: 'You rearrange tiles instead of dragging windows around.', check: (s) => ev(s, 'movewindow') || ev(s, 'mousedrag') },
  { id: 'workspace', chapter: 'Hyprland basics', title: 'Switch workspaces', goal: 'Go to workspace 3.', steps: ['Press MOD+3', 'Come back with MOD+1', 'Or click the numbers in the bar'], why: 'Workspaces are like several desktops. Keep your browser on 2, terminals on 1, music on 5…', windows: 'Like Win+Ctrl+→ virtual desktops', check: (s) => ev(s, 'ws:3') },
  { id: 'movews', chapter: 'Hyprland basics', title: 'Send a window to another workspace', goal: 'Move the focused window to workspace 2.', steps: ['Focus a window', 'Press MOD+SHIFT+2'], why: 'The window travels and Hyprland follows it.', check: (s) => ev(s, 'movetows') },
  { id: 'float', chapter: 'Hyprland basics', title: 'Float and fullscreen', goal: 'Toggle floating (MOD+V) and fullscreen (MOD+F).', steps: ['MOD+V lifts a window out of the tiling layout', 'MOD+drag moves it, MOD+right-drag resizes it', 'MOD+F makes a window fullscreen; press again to exit'], why: 'Some apps (calculators, dialogs) feel better floating.', check: (s) => ev(s, 'float') && ev(s, 'fullscreen') },
  { id: 'close', chapter: 'Hyprland basics', title: 'Close a window', goal: 'Close a window with MOD+C.', steps: ['Focus a window', 'Press MOD+C (killactive)'], why: 'Windows have no title bar or ✕ button here. You close them with a keybind.', windows: 'Like Alt+F4', check: (s) => Object.keys(s.events).some((e) => e.startsWith('close:')) },
  // ---------------- terminal basics
  { id: 'pwd', chapter: 'Terminal basics', title: 'Where am I?', goal: 'Print the current directory.', steps: ['In a terminal type: pwd', 'Press Enter'], why: 'The terminal always has a "current folder". pwd = print working directory. ~ means /home/arch.', windows: 'Like "cd" with no arguments in cmd', check: (s) => ev(s, 'cmd:pwd') },
  { id: 'ls', chapter: 'Terminal basics', title: 'List files, including hidden ones', goal: 'Run ls -la in your home folder.', steps: ['ls      → names', 'ls -l   → details', 'ls -la  → also hidden "dotfiles"'], why: 'Files starting with . are hidden. Your settings live in them (like .config/).', windows: 'Like dir /a', check: (s) => ev(s, 'ls-a') && ev(s, 'ls-l') },
  { id: 'cd', chapter: 'Terminal basics', title: 'Move around', goal: 'cd into ~/Documents, then back with cd ..', steps: ['cd Documents', 'cd ..', 'Tip: press Tab to auto-complete names'], why: 'cd changes directory. .. is the parent, ~ is home, - is the previous one.', check: (s) => ev(s, 'cmd:cd') },
  { id: 'mkdir', chapter: 'Files', title: 'Create a folder', goal: 'Create the folder ~/projects', steps: ['mkdir ~/projects'], why: 'mkdir -p a/b/c creates every missing parent too.', windows: 'Like md projects', check: () => vfs.isDir(HOME + '/projects') },
  { id: 'echo', chapter: 'Files', title: 'Write a file from the terminal', goal: 'Create ~/projects/hello.txt containing the text hello arch', steps: ['echo "hello arch" > ~/projects/hello.txt', 'Check it with: cat ~/projects/hello.txt'], why: '> sends a command\'s output into a file (overwrites). >> appends.', check: () => fileHas(HOME + '/projects/hello.txt', /hello arch/i) },
  { id: 'cp', chapter: 'Files', title: 'Copy a file', goal: 'Copy ~/notes.txt into ~/Documents/', steps: ['cp ~/notes.txt ~/Documents/'], why: 'cp SOURCE DEST. Use cp -r for folders.', check: () => vfs.exists(HOME + '/Documents/notes.txt') },
  { id: 'mv', chapter: 'Files', title: 'Move a file', goal: 'Move ~/Downloads/wallpaper.png into ~/Pictures/', steps: ['mv ~/Downloads/wallpaper.png ~/Pictures/'], why: 'mv moves AND renames: mv old.txt new.txt', check: () => vfs.exists(HOME + '/Pictures/wallpaper.png') && !vfs.exists(HOME + '/Downloads/wallpaper.png') },
  { id: 'rm', chapter: 'Files', title: 'Delete a folder', goal: 'Delete ~/Downloads/old-junk and everything inside it.', steps: ['rm -r ~/Downloads/old-junk', 'Careful: the terminal has no recycle bin!'], why: 'rm deletes files; -r (recursive) is needed for folders. (Thunar moves things to Trash instead.)', windows: 'Like rmdir /s', check: () => !vfs.exists(HOME + '/Downloads/old-junk') },
  { id: 'nano', chapter: 'Files', title: 'Edit a file in nano', goal: 'Open ~/projects/hello.txt in nano, change it, save with Ctrl+O and exit with Ctrl+X.', steps: ['nano ~/projects/hello.txt', 'Type something', 'Ctrl+O, Enter (save)', 'Ctrl+X (exit)'], why: 'nano is the friendliest terminal editor. The ^ in its menu means Ctrl.', check: (s) => ev(s, 'saved:' + HOME + '/projects/hello.txt') },
  { id: 'pipe', chapter: 'Files', title: 'Pipes and grep', goal: 'Filter a command\'s output with grep, e.g. cat /etc/os-release | grep NAME', steps: ['cat /etc/os-release | grep NAME', 'The | sends the output of one command into the next'], why: 'Pipes let you combine small tools: ps aux | grep kitty, pacman -Q | grep hypr…', check: (s) => ev(s, 'grep-pipe') },
  { id: 'chmod', chapter: 'Files', title: 'Run a script', goal: 'Make ~/Downloads/hello.sh executable and run it.', steps: ['cd ~/Downloads', 'chmod +x hello.sh', './hello.sh'], why: 'Linux won\'t run a file unless it has the executable (x) permission. ./ means "in this folder".', check: (s) => ev(s, 'script') },
  // ---------------- packages & system
  { id: 'sudo', chapter: 'Packages & system', title: 'Become root with sudo', goal: 'Run any command with sudo (password: arch).', steps: ['sudo whoami', 'Type the password arch. Nothing appears while you type: that is normal!'], why: 'sudo runs ONE command as the administrator (root). It is like "Run as administrator".', windows: 'Like Run as administrator / UAC', check: (s) => ev(s, 'sudo') },
  { id: 'update', chapter: 'Packages & system', title: 'Update the system', goal: 'Run a full system upgrade.', steps: ['sudo pacman -Syu', 'Press Enter to accept [Y/n]'], why: '-S sync, -y refresh the database, -u upgrade. Arch is "rolling release": update often.', windows: 'Like Windows Update, but for every app too', check: (s) => ev(s, 'pacman-syu') },
  { id: 'search', chapter: 'Packages & system', title: 'Search for software', goal: 'Search the repos for a browser.', steps: ['pacman -Ss browser'], why: 'No need for sudo to search. -Ss = search sync databases.', check: (s) => ev(s, 'pacman-ss') },
  { id: 'install', chapter: 'Packages & system', title: 'Install a program', goal: 'Install fastfetch and run it.', steps: ['sudo pacman -S fastfetch', 'fastfetch'], why: 'One command downloads, verifies and installs software and its dependencies. No installers, no "Next > Next".', windows: 'Like winget install', check: (s) => ev(s, 'installed:fastfetch') && ev(s, 'fastfetch') },
  { id: 'gui-install', chapter: 'Packages & system', title: 'Install a GUI app', goal: 'Install firefox (or gnome-calculator) and launch it.', steps: ['sudo pacman -S firefox', 'Open it with MOD+B or from the launcher (MOD+R)'], why: 'Apps installed with pacman show up in the launcher automatically.', check: (s) => ev(s, 'open:firefox') || ev(s, 'open:calculator') },
  { id: 'remove', chapter: 'Packages & system', title: 'Uninstall a package', goal: 'Install cowsay, try it, then remove it with -Rns.', steps: ['sudo pacman -S cowsay', 'cowsay hello', 'sudo pacman -Rns cowsay'], why: '-R removes; -n removes config files; -s also removes dependencies nobody else needs.', check: (s) => ev(s, 'removed:cowsay') },
  { id: 'aur', chapter: 'Packages & system', title: 'Use the AUR with yay', goal: 'Install an AUR package with yay (e.g. hyprshot).', steps: ['yay -S hyprshot', 'Do NOT use sudo with yay. It asks itself'], why: 'The AUR is a huge community collection of build recipes. yay builds and installs them.', check: (s) => ev(s, 'installed:hyprshot') || ev(s, 'installed:visual-studio-code-bin') || ev(s, 'installed:spotify') || ev(s, 'installed:cava') },
  { id: 'service', chapter: 'Packages & system', title: 'Start a service', goal: 'Install bluez and enable the bluetooth service now and at boot.', steps: ['sudo pacman -S bluez', 'sudo systemctl enable --now bluetooth', 'systemctl status bluetooth'], why: 'Services are background programs managed by systemd. enable = start at boot, --now = also start right away.', windows: 'Like services.msc', check: (s) => !!s.services.bluetooth?.enabled && !!s.services.bluetooth?.active },
  { id: 'kill', chapter: 'Packages & system', title: 'Kill a process', goal: 'Kill a process from btop (k) or with kill <PID>.', steps: ['btop (select a process with arrows, press k)', 'or: ps aux | grep thunar, then kill <PID>'], why: 'Every running program is a process with an ID (PID).', windows: 'Like Task Manager → End task', check: (s) => ev(s, 'kill') },
  { id: 'man', chapter: 'Packages & system', title: 'Read the manual', goal: 'Open a man page, e.g. man pacman, and quit it with q.', steps: ['man pacman', 'Scroll with arrows/space, quit with q'], why: 'Almost every command has a manual. The answer is often one man away.', check: (s) => ev(s, 'man') },
  // ---------------- ricing
  { id: 'rice', chapter: 'Customise (ricing)', title: 'Edit hyprland.conf', goal: 'Change gaps_out to 20 in ~/.config/hypr/hyprland.conf and reload.', steps: ['nano ~/.config/hypr/hyprland.conf', 'Find gaps_out = 10 and change it to 20', 'Save (Ctrl+O, Enter), exit (Ctrl+X)', 'hyprctl reload'], why: 'On Hyprland the whole desktop is a text file. Change it, reload, done.', check: (s) => s.config.gaps_out === 20 && ev(s, 'hypr-reload') },
  { id: 'rice-apply', chapter: 'Customise (ricing)', title: 'Try a whole new look', goal: 'Apply a rice from the terminal or the Rice Gallery (MOD+G).', steps: ['rice list', 'rice apply nord', 'rice undo (goes back to your old look)'], why: 'Sharing a "rice", a finished desktop look, is a big part of the Hyprland community.', check: (s) => ev(s, 'rice-apply') },
  { id: 'hyprctl', chapter: 'Customise (ricing)', title: 'Control Hyprland from the terminal', goal: 'Use hyprctl dispatch, e.g. hyprctl dispatch workspace 4', steps: ['hyprctl clients (list windows)', 'hyprctl dispatch workspace 4'], why: 'Everything a keybind does, you can script with hyprctl.', check: (s) => ev(s, 'hyprctl-dispatch') },
  { id: 'notify', chapter: 'Customise (ricing)', title: 'Send a notification', goal: 'Run notify-send "Hello" "from the terminal"', steps: ['notify-send "Hello" "from the terminal"'], why: 'Scripts use notify-send to pop up messages, for example when a long task finishes.', check: (s) => ev(s, 'notify-send') },
  { id: 'lock', chapter: 'Customise (ricing)', title: 'Lock the screen', goal: 'Lock with MOD+L and unlock with the password arch.', steps: ['MOD+L', 'Type arch, Enter'], why: 'hyprlock is Hyprland\'s lock screen.', windows: 'Like Win+L', check: (s) => ev(s, 'unlocked') },
  { id: 'logout', chapter: 'Customise (ricing)', title: 'Exit Hyprland and come back', goal: 'Exit Hyprland (MOD+M), then type Hyprland in the TTY to start it again.', steps: ['MOD+M exits to the text console (TTY)', 'Type: Hyprland'], why: 'Hyprland is just a program started from the console. No magic.', check: (s) => ev(s, 'cmd:Hyprland') || ev(s, 'cmd:hyprland') },
]

export const CHAPTERS = [...new Set(MISSIONS.map((m) => m.chapter))]

/** Completes missions as the user plays and announces them. */
export function MissionWatcher() {
  const st = useSys()
  useEffect(() => {
    const s = useSys.getState()
    for (const m of MISSIONS) {
      if (s.missionsDone.includes(m.id)) continue
      let ok = false
      try { ok = m.check(s) } catch { ok = false }
      if (ok) {
        s.completeMission(m.id)
        const done = useSys.getState().missionsDone.length
        s.notify(`✔ Mission complete: ${m.title}`, `${done}/${MISSIONS.length} done. Open the Tutor (${s.config.mainMod}+T) for the next one.`, { app: 'archland-tutor', urgency: 'low' })
      }
    }
  }, [st.events, st.fsVersion, st.windows, st.services, st.config, st.focusOrder, st.missionsDone])
  return null
}
