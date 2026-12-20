import type { DirNode, Node } from './fs'
import { DEFAULT_HYPR_CONF } from './hyprconf'
import { PACKAGES } from './packages'

const now = Date.now()
const f = (content: string, owner = 'root', mode = 0o644): Node => ({ type: 'file', content, owner, mode, mtime: now - Math.floor(Math.random() * 9e8) })
const d = (children: Record<string, Node>, owner = 'root', mode = 0o755): DirNode => ({ type: 'dir', children, owner, mode, mtime: now - Math.floor(Math.random() * 9e8) })
const u = (content: string) => f(content, 'arch')
const ud = (children: Record<string, Node> = {}) => d(children, 'arch')

export const BIN_STUB = '\x7fELF (binary, managed by pacman)\n'

const OS_RELEASE = `NAME="Arch Linux"
PRETTY_NAME="Arch Linux"
ID=arch
BUILD_ID=rolling
ANSI_COLOR="38;2;23;147;209"
HOME_URL="https://archlinux.org/"
DOCUMENTATION_URL="https://wiki.archlinux.org/"
SUPPORT_URL="https://bbs.archlinux.org/"
BUG_REPORT_URL="https://gitlab.archlinux.org/groups/archlinux/-/issues"
PRIVACY_POLICY_URL="https://terms.archlinux.org/docs/privacy-policy/"
LOGO=archlinux-logo
`

const PACMAN_CONF = `#
# /etc/pacman.conf
#
# See the pacman.conf(5) manpage for option and repository directives

[options]
HoldPkg     = pacman glibc
Architecture = auto
Color
CheckSpace
ParallelDownloads = 5
SigLevel    = Required DatabaseOptional
LocalFileSigLevel = Optional

[core]
Include = /etc/pacman.d/mirrorlist

[extra]
Include = /etc/pacman.d/mirrorlist

#[multilib]
#Include = /etc/pacman.d/mirrorlist
`

const BASHRC = `#
# ~/.bashrc
#

# If not running interactively, don't do anything
[[ $- != *i* ]] && return

alias ls='ls --color=auto'
alias grep='grep --color=auto'
alias ll='ls -la'
PS1='[\\u@\\h \\W]\\$ '
`

const NOTES = `Welcome to Archland!
====================

This is a sandbox. Nothing you do here can break your real computer,
so experiment freely. Some things to try:

  * Open the Tutor (ALT+T) for guided missions.
  * Press ALT+/ any time for the keybinding cheat sheet.
  * Run  fastfetch  (after installing it with  sudo pacman -S fastfetch).
  * Edit ~/.config/hypr/hyprland.conf and run  hyprctl reload.

Your password (for sudo and the lock screen) is: arch
`

const KITTY_CONF = `# ~/.config/kitty/kitty.conf
font_family      JetBrains Mono
font_size        11.0
background_opacity 0.88
cursor_shape     block
confirm_os_window_close 0
`

const WAYBAR_CONF = `// ~/.config/waybar/config.jsonc
{
    "layer": "top",
    "position": "top",
    "modules-left": ["custom/launcher", "hyprland/workspaces", "hyprland/window"],
    "modules-center": ["clock"],
    "modules-right": ["cpu", "memory", "network", "pulseaudio", "battery", "custom/power"]
}
`

const SCRIPT = `#!/bin/bash
# A tiny shell script. Make it executable with:  chmod +x hello.sh
# then run it with:  ./hello.sh
echo "Hello from a bash script!"
echo "You are $USER and you are in $PWD"
date
`

const FSTAB = `# /etc/fstab: static file system information.
# <file system>  <dir>  <type>  <options>  <dump>  <pass>
UUID=4f1c-9a2e   /boot  vfat    defaults   0 2
UUID=b7d1e2c4    /      ext4    rw,relatime 0 1
`

const MIRRORLIST = `## Arch Linux repository mirrorlist (sandbox)
Server = https://geo.mirror.pkgbuild.com/$repo/os/$arch
Server = https://mirror.rackspace.com/archlinux/$repo/os/$arch
`

export function buildInitialFs(): DirNode {
  const bin: Record<string, Node> = {}
  for (const p of PACKAGES) if (p.preinstalled) for (const b of p.bins ?? []) bin[b] = f(BIN_STUB, 'root', 0o755)

  return d({
    bin: f('-> usr/bin (symlink)\n'),
    boot: d({ 'vmlinuz-linux': f(BIN_STUB), 'initramfs-linux.img': f(BIN_STUB), EFI: d({}) }),
    dev: d({ null: f(''), sda: f(''), sda1: f(''), sda2: f('') }),
    etc: d({
      'os-release': f(OS_RELEASE),
      hostname: f('archlinux\n'),
      'pacman.conf': f(PACMAN_CONF),
      'pacman.d': d({ mirrorlist: f(MIRRORLIST) }),
      fstab: f(FSTAB),
      passwd: f('root:x:0:0::/root:/bin/bash\narch:x:1000:1000:arch:/home/arch:/bin/bash\n'),
      shadow: f('root:!*:20000::::::\narch:$6$sandbox$hidden:20000:0:99999:7:::\n', 'root', 0o600),
      sudoers: f('root ALL=(ALL:ALL) ALL\n%wheel ALL=(ALL:ALL) ALL\n', 'root', 0o440),
      'locale.conf': f('LANG=en_US.UTF-8\n'),
      'vconsole.conf': f('KEYMAP=us\n'),
      localtime: f('-> /usr/share/zoneinfo/UTC\n'),
      systemd: d({ system: d({}) }),
    }),
    home: d({
      arch: ud({
        '.bashrc': u(BASHRC),
        '.bash_profile': u('#\n# ~/.bash_profile\n#\n[[ -f ~/.bashrc ]] && . ~/.bashrc\n\n# start Hyprland on tty1\n[ "$(tty)" = "/dev/tty1" ] && exec Hyprland\n'),
        '.bash_history': u(''),
        '.config': ud({
          hypr: ud({ 'hyprland.conf': u(DEFAULT_HYPR_CONF), 'hyprlock.conf': u('# hyprlock config\nbackground {\n    blur_passes = 3\n}\n') }),
          kitty: ud({ 'kitty.conf': u(KITTY_CONF) }),
          waybar: ud({ 'config.jsonc': u(WAYBAR_CONF), 'style.css': u('* { font-family: "JetBrains Mono"; font-size: 13px; }\n') }),
        }),
        '.local': ud({ share: ud({ Trash: ud({ files: ud() }) }) }),
        Desktop: ud(),
        Documents: ud({ 'todo.md': u('# TODO\n\n- [x] Install Arch\n- [x] Install Hyprland\n- [ ] Learn the terminal\n- [ ] Rice my desktop\n') }),
        Downloads: ud({
          'wallpaper.png': u('PNG (image data, 3840 x 2160)\n'),
          'old-junk': ud({ 'setup.exe': u('MZ (a Windows executable. It will not run here!)\n'), 'readme.txt': u('Old stuff. Safe to delete.\n') }),
          'hello.sh': u(SCRIPT),
        }),
        Music: ud(),
        Pictures: ud({ Screenshots: ud() }),
        Videos: ud(),
        'notes.txt': u(NOTES),
      }),
    }),
    proc: d({
      cpuinfo: f('processor\t: 0\nvendor_id\t: GenuineIntel\nmodel name\t: Intel(R) Core(TM) i7-12700H\ncpu MHz\t\t: 2688.000\ncores\t\t: 8\n'),
      meminfo: f('MemTotal:       16243568 kB\nMemFree:         9612344 kB\nMemAvailable:   12904112 kB\n'),
      version: f('Linux version 6.12.4-arch1-1 (linux@archlinux) (gcc (GCC) 14.2.1) #1 SMP PREEMPT_DYNAMIC\n'),
    }),
    root: d({}, 'root', 0o700),
    tmp: d({}, 'root', 0o777),
    usr: d({
      bin: d(bin),
      lib: d({}),
      share: d({ man: d({}), applications: d({}), wallpapers: d({}) }),
      local: d({ bin: d({}) }),
    }),
    var: d({
      log: d({ 'pacman.log': f('[2024-12-01T10:12:01+0000] [PACMAN] Running \'pacstrap /mnt base linux linux-firmware\'\n[2024-12-01T10:14:40+0000] [ALPM] installed hyprland (0.45.2-1)\n') }),
      cache: d({ pacman: d({ pkg: d({}) }) }),
      lib: d({ pacman: d({}) }),
    }),
  })
}
