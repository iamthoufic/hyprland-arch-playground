// The curated package repository of the sandbox.

export type Pkg = {
  name: string
  repo: 'core' | 'extra' | 'aur'
  version: string
  newVersion?: string // offered by `pacman -Syu`
  desc: string
  dl: number // MiB
  size: number // installed MiB
  deps?: string[]
  bins?: string[]
  app?: string // GUI app id it provides
  preinstalled?: boolean
  essential?: boolean // refuses to be removed
  service?: string
  url?: string
}

export const PACKAGES: Pkg[] = [
  // ---- base system ----
  { name: 'base', repo: 'core', version: '3-2', desc: 'Minimal package set to define a basic Arch Linux installation', dl: 0, size: 0, preinstalled: true, essential: true, deps: ['bash', 'coreutils', 'pacman', 'systemd', 'filesystem'] },
  { name: 'filesystem', repo: 'core', version: '2024.11.21-1', desc: 'Base Arch Linux files', dl: 0.1, size: 0.1, preinstalled: true, essential: true },
  { name: 'linux', repo: 'core', version: '6.12.4.arch1-1', newVersion: '6.12.6.arch1-1', desc: 'The Linux kernel and modules', dl: 138, size: 142, preinstalled: true, essential: true },
  { name: 'linux-firmware', repo: 'core', version: '20241111-1', newVersion: '20241210-1', desc: 'Firmware files for Linux', dl: 255, size: 702, preinstalled: true },
  { name: 'bash', repo: 'core', version: '5.2.037-1', desc: 'The GNU Bourne Again shell', dl: 1.9, size: 9.3, preinstalled: true, essential: true, bins: ['bash', 'sh'] },
  { name: 'coreutils', repo: 'core', version: '9.5-2', desc: 'The basic file, shell and text manipulation utilities of the GNU operating system', dl: 2.8, size: 16.6, preinstalled: true, essential: true, bins: ['ls', 'dir', 'pwd', 'mkdir', 'rmdir', 'touch', 'cp', 'mv', 'rm', 'cat', 'head', 'tail', 'wc', 'chmod', 'chown', 'date', 'whoami', 'id', 'uname', 'hostname', 'uptime', 'df', 'du', 'env', 'printenv', 'sleep', 'true', 'false', 'yes', 'basename', 'dirname', 'sort', 'uniq', 'tr', 'cut', 'tee', 'seq', 'stat', 'ln', 'nproc', 'rev'] },
  { name: 'util-linux', repo: 'core', version: '2.40.2-1', desc: 'Miscellaneous system utilities for Linux', dl: 5.3, size: 17.6, preinstalled: true, essential: true, bins: ['lsblk', 'lscpu', 'kill', 'more', 'su'] },
  { name: 'procps-ng', repo: 'core', version: '4.0.4-3', desc: 'Utilities for monitoring your system and its processes', dl: 0.9, size: 2.4, preinstalled: true, bins: ['ps', 'free', 'pkill', 'pgrep', 'top', 'killall'] },
  { name: 'grep', repo: 'core', version: '3.11-1', desc: 'A string search utility', dl: 0.3, size: 0.9, preinstalled: true, bins: ['grep'] },
  { name: 'findutils', repo: 'core', version: '4.10.0-2', desc: 'GNU utilities to locate files', dl: 0.5, size: 1.6, preinstalled: true, bins: ['find'] },
  { name: 'file', repo: 'core', version: '5.46-1', desc: 'File type identification utility', dl: 0.4, size: 8.7, preinstalled: true, bins: ['file'] },
  { name: 'which', repo: 'core', version: '2.21-6', desc: 'A utility to show the full path of commands', dl: 0.02, size: 0.03, preinstalled: true, bins: ['which'] },
  { name: 'less', repo: 'core', version: '1:668-1', desc: 'A terminal based program for viewing text files', dl: 0.2, size: 0.4, preinstalled: true, bins: ['less'] },
  { name: 'man-db', repo: 'core', version: '2.13.0-1', desc: 'A utility for reading man pages', dl: 1.4, size: 4.3, preinstalled: true, bins: ['man'] },
  { name: 'pacman', repo: 'core', version: '7.0.0.r3.g7736133-1', desc: 'A library-based package manager with dependency support', dl: 0.9, size: 4.7, preinstalled: true, essential: true, bins: ['pacman'] },
  { name: 'systemd', repo: 'core', version: '256.8-1', newVersion: '257.1-1', desc: 'system and service manager', dl: 7.9, size: 28.4, preinstalled: true, essential: true, bins: ['systemctl', 'journalctl', 'reboot', 'poweroff', 'shutdown', 'hostnamectl', 'timedatectl'] },
  { name: 'sudo', repo: 'core', version: '1.9.16.p2-1', desc: 'Give certain users the ability to run some commands as root', dl: 1.8, size: 7.5, preinstalled: true, essential: true, bins: ['sudo'] },
  { name: 'iproute2', repo: 'core', version: '6.12.0-1', desc: 'IP Routing Utilities', dl: 1.2, size: 3.8, preinstalled: true, bins: ['ip'] },
  { name: 'iputils', repo: 'core', version: '20240905-1', desc: 'Network monitoring tools, including ping', dl: 0.1, size: 0.2, preinstalled: true, bins: ['ping'] },
  { name: 'networkmanager', repo: 'extra', version: '1.50.0-1', desc: 'Network connection manager and user applications', dl: 6.0, size: 22.3, preinstalled: true, bins: ['nmcli'], service: 'NetworkManager' },
  { name: 'nano', repo: 'core', version: '8.2-1', desc: 'Pico editor clone with enhancements', dl: 0.6, size: 2.5, preinstalled: true, bins: ['nano'] },
  { name: 'curl', repo: 'core', version: '8.11.1-1', desc: 'command line tool and library for transferring data with URLs', dl: 1.0, size: 2.0, preinstalled: true, bins: ['curl'] },
  { name: 'wget', repo: 'extra', version: '1.25.0-1', desc: 'Network utility to retrieve files from the web', dl: 0.8, size: 3.1, bins: ['wget'] },
  { name: 'base-devel', repo: 'core', version: '1-2', desc: 'Basic tools to build Arch Linux packages', dl: 0, size: 0, preinstalled: true },
  // ---- desktop ----
  { name: 'hyprland', repo: 'extra', version: '0.45.2-1', newVersion: '0.46.1-1', desc: 'a highly customizable dynamic tiling Wayland compositor', dl: 3.0, size: 10.5, preinstalled: true, essential: true, bins: ['Hyprland', 'hyprland', 'hyprctl'], url: 'https://hyprland.org' },
  { name: 'hyprlock', repo: 'extra', version: '0.5.0-1', desc: "hyprland's GPU-accelerated screen locking utility", dl: 0.3, size: 0.9, preinstalled: true, bins: ['hyprlock'] },
  { name: 'waybar', repo: 'extra', version: '0.11.0-3', desc: 'Highly customizable Wayland bar for Sway and Wlroots based compositors', dl: 0.8, size: 2.6, preinstalled: true, bins: ['waybar'] },
  { name: 'wofi', repo: 'extra', version: '1.4.1-1', desc: 'launcher for wlroots-based wayland compositors', dl: 0.1, size: 0.2, preinstalled: true, bins: ['wofi'] },
  { name: 'mako', repo: 'extra', version: '1.9.0-1', desc: 'Lightweight notification daemon for Wayland', dl: 0.05, size: 0.15, preinstalled: true, bins: ['mako'] },
  { name: 'libnotify', repo: 'extra', version: '0.8.3-1', desc: 'Library for sending desktop notifications', dl: 0.05, size: 0.3, preinstalled: true, bins: ['notify-send'] },
  { name: 'kitty', repo: 'extra', version: '0.38.0-1', desc: 'A modern, hackable, featureful, OpenGL-based terminal emulator', dl: 9.4, size: 32.1, preinstalled: true, bins: ['kitty'], app: 'kitty' },
  { name: 'thunar', repo: 'extra', version: '4.20.0-1', desc: 'Modern, fast and easy-to-use file manager for Xfce', dl: 1.9, size: 9.6, preinstalled: true, bins: ['thunar'], app: 'thunar' },
  { name: 'mousepad', repo: 'extra', version: '0.6.3-1', desc: 'Simple text editor for Xfce', dl: 0.7, size: 3.9, preinstalled: true, bins: ['mousepad'], app: 'mousepad' },
  { name: 'btop', repo: 'extra', version: '1.4.0-2', desc: 'A monitor of system resources, bpytop ported to C++', dl: 0.6, size: 1.6, preinstalled: true, bins: ['btop'] },
  { name: 'pipewire', repo: 'extra', version: '1:1.2.7-1', desc: 'Low-latency audio/video router and processor', dl: 1.2, size: 4.9, preinstalled: true },
  { name: 'wireplumber', repo: 'extra', version: '0.5.7-1', desc: 'Session / policy manager implementation for PipeWire', dl: 0.4, size: 1.8, preinstalled: true },
  { name: 'archland-tools', repo: 'extra', version: '1.0-1', desc: 'Sandbox helpers: Hyprland settings & Archland Tutor', dl: 0.1, size: 0.3, preinstalled: true, essential: true, bins: ['archland-settings', 'archland-tutor', 'archland-cheatsheet', 'archland-commands', 'archland-rices', 'rice', 'tldr'] },
  { name: 'yay', repo: 'aur', version: '12.4.2-1', desc: 'Yet another yogurt. Pacman wrapper and AUR helper written in go.', dl: 2.9, size: 8.8, preinstalled: true, bins: ['yay'] },
  // ---- installable extras ----
  { name: 'fastfetch', repo: 'extra', version: '2.31.0-1', desc: 'Like Neofetch, but much faster because written in C', dl: 0.6, size: 2.3, bins: ['fastfetch'] },
  { name: 'neofetch', repo: 'extra', version: '7.1.0-2', desc: 'A CLI system information tool written in BASH that supports displaying images.', dl: 0.08, size: 0.3, bins: ['neofetch'] },
  { name: 'htop', repo: 'extra', version: '3.3.0-3', desc: 'Interactive process viewer', dl: 0.2, size: 0.4, bins: ['htop'] },
  { name: 'tree', repo: 'extra', version: '2.2.1-1', desc: 'A directory listing program displaying a depth indented list of files', dl: 0.05, size: 0.1, bins: ['tree'] },
  { name: 'cowsay', repo: 'extra', version: '3.8.4-1', desc: 'Configurable talking cow (and a few other creatures)', dl: 0.02, size: 0.05, bins: ['cowsay'] },
  { name: 'figlet', repo: 'extra', version: '2.2.5-6', desc: 'A program for making large letters out of ordinary text', dl: 0.1, size: 0.6, bins: ['figlet'] },
  { name: 'cmatrix', repo: 'extra', version: '2.0-3', desc: 'A curses-based scrolling "Matrix"-like screen', dl: 0.02, size: 0.05, bins: ['cmatrix'] },
  { name: 'sl', repo: 'extra', version: '5.05-4', desc: 'Steam Locomotive runs across your terminal when you type "sl" as you meant to type "ls".', dl: 0.01, size: 0.03, bins: ['sl'] },
  { name: 'git', repo: 'extra', version: '2.47.1-1', desc: 'the fast distributed version control system', dl: 6.7, size: 28.3, bins: ['git'], deps: ['perl'] },
  { name: 'perl', repo: 'core', version: '5.40.0-1', desc: 'A highly capable, feature-rich programming language', dl: 15.1, size: 59.6, bins: [] },
  { name: 'python', repo: 'core', version: '3.12.7-1', desc: 'The Python programming language', dl: 13.0, size: 69.2, bins: ['python', 'python3'] },
  { name: 'firefox', repo: 'extra', version: '133.0.3-1', desc: 'Fast, Private & Safe Web Browser', dl: 72.3, size: 248.9, bins: ['firefox'], app: 'firefox', deps: ['ffmpeg'] },
  { name: 'ffmpeg', repo: 'extra', version: '2:7.1-4', desc: 'Complete solution to record, convert and stream audio and video', dl: 12.4, size: 39.0 },
  { name: 'gnome-calculator', repo: 'extra', version: '47.1-1', desc: 'GNOME Scientific calculator', dl: 1.9, size: 9.2, bins: ['gnome-calculator'], app: 'calculator' },
  { name: 'bluez', repo: 'extra', version: '5.79-1', desc: 'Daemons for the bluetooth protocol stack', dl: 1.3, size: 4.6, bins: ['bluetoothctl'], service: 'bluetooth' },
  { name: 'openssh', repo: 'core', version: '9.9p1-2', desc: 'SSH protocol implementation for remote login, command execution and file transfer', dl: 1.4, size: 6.1, bins: ['ssh'], service: 'sshd' },
  { name: 'docker', repo: 'extra', version: '1:27.4.0-1', desc: 'Pack, ship and run any application as a lightweight container', dl: 27.0, size: 100.4, bins: ['docker'], service: 'docker' },
  { name: 'vim', repo: 'extra', version: '9.1.0866-1', desc: 'Vi Improved, a highly configurable, improved version of the vi text editor', dl: 2.0, size: 4.4, bins: ['vim', 'vi'] },
  { name: 'hyprpaper', repo: 'extra', version: '0.7.1-2', desc: 'a blazing fast wayland wallpaper utility with IPC controls', dl: 0.2, size: 0.6 },
  { name: 'grim', repo: 'extra', version: '1.4.1-2', desc: 'Screenshot utility for Wayland', dl: 0.02, size: 0.05 },
  { name: 'ttf-jetbrains-mono-nerd', repo: 'extra', version: '3.3.0-1', desc: 'Patched font JetBrains Mono from nerd fonts library', dl: 26.0, size: 49.7 },
  { name: 'visual-studio-code-bin', repo: 'aur', version: '1.96.2-1', desc: 'Visual Studio Code (vscode): editor for building and debugging modern web and cloud applications', dl: 104.0, size: 380.0 },
  { name: 'spotify', repo: 'aur', version: '1:1.2.52.442-1', desc: 'A proprietary music streaming service', dl: 118.0, size: 307.0 },
  { name: 'hyprshot', repo: 'aur', version: '1.3.0-2', desc: 'Hyprshot is an utility to easily take screenshots in Hyprland using your mouse.', dl: 0.01, size: 0.02, deps: ['grim'] },
  { name: 'cava', repo: 'aur', version: '0.10.2-1', desc: 'Console-based Audio Visualizer for Alsa', dl: 0.2, size: 0.5 },
]

export const PKG = Object.fromEntries(PACKAGES.map((p) => [p.name, p])) as Record<string, Pkg>

export const DEFAULT_INSTALLED: Record<string, string> = Object.fromEntries(
  PACKAGES.filter((p) => p.preinstalled).map((p) => [p.name, p.version]),
)

/** Which package provides a binary. */
export function providerOf(bin: string): Pkg | undefined {
  return PACKAGES.find((p) => p.bins?.includes(bin))
}
