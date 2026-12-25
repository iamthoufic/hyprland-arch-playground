// One source of truth for the Commands app and the `tldr` terminal command.
// Every example here runs inside the Archland shell.

export type Example = { c: string; d: string }
export type RefEntry = {
  name: string
  desc: string
  examples: Example[]
  win?: string // the closest Windows equivalent
  note?: string
  danger?: boolean // examples are pre-typed, never auto-run
}
export type RefCategory = { id: string; title: string; blurb: string; entries: RefEntry[] }

export const REF: RefCategory[] = [
  {
    id: 'start',
    title: 'Start here',
    blurb: 'Lost? These are the commands to find your way and get help.',
    entries: [
      { name: 'pwd', desc: 'Print where you are (the current folder).', win: 'cd (with no arguments)', examples: [{ c: 'pwd', d: 'Show the current folder' }] },
      { name: 'ls', desc: 'List what is in a folder.', win: 'dir', examples: [{ c: 'ls', d: 'List this folder' }, { c: 'ls -la', d: 'Long list, including hidden files (names that start with .)' }, { c: 'ls ~/Downloads', d: 'List another folder' }] },
      { name: 'cd', desc: 'Change folder.', win: 'cd', examples: [{ c: 'cd Documents', d: 'Go into Documents' }, { c: 'cd ..', d: 'Go up one level' }, { c: 'cd ~', d: 'Go home (/home/arch). Plain cd does the same' }, { c: 'cd -', d: 'Go back to the previous folder' }] },
      { name: 'man', desc: 'Read the manual for a command. q quits, / searches.', win: 'command /?', examples: [{ c: 'man ls', d: 'Manual page for ls' }, { c: 'man pacman', d: 'Manual page for pacman' }] },
      { name: 'tldr', desc: 'Short, practical examples for a command (this page, in the terminal).', examples: [{ c: 'tldr grep', d: 'Examples for a command' }, { c: 'tldr pacman', d: 'The most useful pacman commands' }] },
      { name: 'help', desc: 'List the shell built-ins (cd, echo, alias…).', examples: [{ c: 'help', d: 'Show shell built-ins' }] },
      { name: 'clear', desc: 'Clear the terminal screen. Ctrl+L does the same.', win: 'cls', examples: [{ c: 'clear', d: 'Clear the screen' }] },
      { name: 'history', desc: 'Show the commands you typed. Use ↑ / ↓ to recall them.', win: 'doskey /history', examples: [{ c: 'history', d: 'Show your command history' }, { c: 'history | grep pacman', d: 'Find a command you typed earlier' }] },
    ],
  },
  {
    id: 'files',
    title: 'Files & folders',
    blurb: 'Create, copy, move and delete. There is no recycle bin in the terminal: rm is permanent.',
    entries: [
      { name: 'touch', desc: 'Create an empty file (or update its timestamp).', win: 'type nul > file', examples: [{ c: 'touch notes.md', d: 'Create notes.md' }] },
      { name: 'mkdir', desc: 'Make a folder.', win: 'mkdir', examples: [{ c: 'mkdir projects', d: 'Make one folder' }, { c: 'mkdir -p projects/web/css', d: 'Make nested folders in one go' }] },
      { name: 'cp', desc: 'Copy files or folders.', win: 'copy / xcopy', examples: [{ c: 'cp notes.txt notes.bak', d: 'Copy a file' }, { c: 'cp -r Documents Documents-backup', d: 'Copy a folder (recursive)' }] },
      { name: 'mv', desc: 'Move or rename.', win: 'move / ren', examples: [{ c: 'mv notes.bak Documents/', d: 'Move a file into a folder' }, { c: 'mv old.txt new.txt', d: 'Rename a file' }] },
      { name: 'rm', desc: 'Delete files. Permanent: there is no undo.', win: 'del / rmdir /s', danger: true, examples: [{ c: 'rm notes.bak', d: 'Delete a file' }, { c: 'rm -r old-folder', d: 'Delete a folder and everything in it' }, { c: 'rm -i *.txt', d: 'Ask before deleting each file' }] },
      { name: 'rmdir', desc: 'Delete an empty folder.', win: 'rmdir', examples: [{ c: 'rmdir empty-folder', d: 'Remove an empty folder' }] },
      { name: 'ln', desc: 'Make a link (shortcut) to a file.', win: 'mklink', examples: [{ c: 'ln -s ~/Documents/todo.md todo', d: 'Symbolic link called todo' }] },
      { name: 'find', desc: 'Search for files by name.', win: 'dir /s file', examples: [{ c: 'find ~ -name "*.txt"', d: 'All .txt files in your home' }, { c: 'find . -type d', d: 'Only folders, from here down' }] },
      { name: 'tree', desc: 'Show a folder as a tree.', win: 'tree', note: 'Not installed yet: run sudo pacman -S tree first.', examples: [{ c: 'tree ~/.config', d: 'See your config folders' }] },
      { name: 'stat', desc: 'Details about a file: size, owner, permissions, dates.', examples: [{ c: 'stat notes.txt', d: 'Full details of a file' }] },
      { name: 'file', desc: 'Guess what kind of file something is.', examples: [{ c: 'file Downloads/hello.sh', d: 'Is it text, a script, an image…?' }] },
      { name: 'du', desc: 'How much space files and folders use.', examples: [{ c: 'du -sh ~/*', d: 'Size of each item in your home' }] },
    ],
  },
  {
    id: 'text',
    title: 'Read, edit & search text',
    blurb: 'On Linux almost all configuration is plain text, so these are used constantly.',
    entries: [
      { name: 'cat', desc: 'Print a file.', win: 'type', examples: [{ c: 'cat notes.txt', d: 'Print a file' }, { c: 'cat /etc/os-release', d: 'Which distro is this?' }] },
      { name: 'less', desc: 'Scroll through a long file. q quits, / searches.', win: 'more', examples: [{ c: 'less /var/log/pacman.log', d: 'Read a log page by page' }] },
      { name: 'head / tail', desc: 'First or last lines of a file.', examples: [{ c: 'head -n 5 notes.txt', d: 'First 5 lines' }, { c: 'tail -n 20 /var/log/pacman.log', d: 'Last 20 lines of a log' }] },
      { name: 'nano', desc: 'Simple terminal text editor. Shortcuts are listed at the bottom: ^ means Ctrl.', win: 'notepad', examples: [{ c: 'nano notes.txt', d: 'Edit a file. Ctrl+O saves, Ctrl+X quits' }, { c: 'nano ~/.config/hypr/hyprland.conf', d: 'Edit your Hyprland config' }] },
      { name: 'vim', desc: 'Powerful modal editor. i to type, Esc then :wq to save and quit, :q! to quit without saving.', examples: [{ c: 'vim notes.txt', d: 'Open a file in vim' }] },
      { name: 'grep', desc: 'Find lines that contain some text.', win: 'findstr', examples: [{ c: 'grep bind ~/.config/hypr/hyprland.conf', d: 'Find all keybind lines' }, { c: 'grep -i error /var/log/pacman.log', d: 'Case-insensitive search' }, { c: 'grep -rn TODO ~/Documents', d: 'Search every file in a folder, with line numbers' }] },
      { name: 'wc', desc: 'Count lines, words and characters.', examples: [{ c: 'wc -l notes.txt', d: 'How many lines?' }] },
      { name: 'sort / uniq', desc: 'Sort lines; remove repeated lines.', examples: [{ c: 'sort notes.txt', d: 'Sort alphabetically' }, { c: 'history | sort | uniq', d: 'Your unique commands' }] },
      { name: 'echo', desc: 'Print text or variables.', win: 'echo', examples: [{ c: 'echo "Hello $USER"', d: 'Print with a variable' }, { c: 'echo "buy milk" >> todo.txt', d: 'Append a line to a file' }] },
    ],
  },
  {
    id: 'pipes',
    title: 'Pipes & redirection',
    blurb: 'Glue small commands together. This is the core idea of the Linux shell.',
    entries: [
      { name: '|  (pipe)', desc: "Send one command's output into the next command.", examples: [{ c: 'ls -la | grep conf', d: 'Only lines that mention conf' }, { c: 'ps aux | grep kitty', d: 'Find a running program' }] },
      { name: '>  and  >>', desc: '> writes output to a file (replacing it). >> appends.', win: '> and >>', examples: [{ c: 'ls > files.txt', d: 'Save a listing to a file' }, { c: 'date >> log.txt', d: 'Add a line to a log' }] },
      { name: '&&  and  ||', desc: '&& runs the next command only if the first succeeded; || only if it failed.', examples: [{ c: 'mkdir demo && cd demo', d: 'Make a folder, then enter it' }, { c: 'cat nope.txt || echo "no such file"', d: 'Fallback when something fails' }] },
      { name: '$( )', desc: 'Put the output of a command inside another command.', examples: [{ c: 'echo "Today is $(date)"', d: 'Command substitution' }] },
      { name: '*  ?  ~', desc: 'Wildcards and shortcuts: * any text, ? one character, ~ your home folder.', examples: [{ c: 'ls *.txt', d: 'Every .txt file here' }, { c: 'ls ~/.config', d: '~ is /home/arch' }] },
    ],
  },
  {
    id: 'pacman',
    title: 'Install software (pacman)',
    blurb: "Arch's package manager. Installing and removing needs sudo (password: arch).",
    entries: [
      { name: 'pacman -Syu', desc: 'Update the whole system. Run this before installing things on a real Arch machine.', win: 'Windows Update / winget upgrade --all', examples: [{ c: 'sudo pacman -Syu', d: 'Sync the package lists and upgrade everything' }] },
      { name: 'pacman -S', desc: 'Install packages.', win: 'winget install', examples: [{ c: 'sudo pacman -S firefox', d: 'Install Firefox' }, { c: 'sudo pacman -S htop neovim', d: 'Install several at once' }] },
      { name: 'pacman -Ss', desc: 'Search the repositories.', win: 'winget search', examples: [{ c: 'pacman -Ss editor', d: 'Search for editors' }] },
      { name: 'pacman -Si / -Qi', desc: 'Info about a package (-Si: in the repos, -Qi: installed).', examples: [{ c: 'pacman -Si firefox', d: 'Version, size, dependencies' }, { c: 'pacman -Qi bash', d: 'Info about an installed package' }] },
      { name: 'pacman -Rns', desc: 'Remove a package, its config files and unneeded dependencies.', win: 'winget uninstall', danger: true, examples: [{ c: 'sudo pacman -Rns firefox', d: 'Uninstall cleanly' }] },
      { name: 'pacman -Q', desc: 'List installed packages.', examples: [{ c: 'pacman -Q', d: 'Everything installed' }, { c: 'pacman -Qe', d: 'Only what you installed explicitly' }, { c: 'pacman -Ql kitty', d: 'Files a package installed' }] },
      { name: 'pacman -Sc', desc: 'Clear the package download cache to free disk space.', examples: [{ c: 'sudo pacman -Sc', d: 'Clean the cache' }] },
      { name: 'yay', desc: 'AUR helper: installs community packages that are not in the official repos.', examples: [{ c: 'yay -S visual-studio-code-bin', d: 'Install from the AUR' }] },
    ],
  },
  {
    id: 'system',
    title: 'System info',
    blurb: 'What is this machine, and how is it doing?',
    entries: [
      { name: 'fastfetch', desc: 'Pretty system summary with the logo.', win: 'winver / systeminfo', note: 'Not installed yet: run sudo pacman -S fastfetch first.', examples: [{ c: 'fastfetch', d: 'OS, kernel, CPU, memory, theme…' }] },
      { name: 'uname', desc: 'Kernel and OS name.', examples: [{ c: 'uname -a', d: 'Everything about the kernel' }, { c: 'uname -r', d: 'Kernel version only' }] },
      { name: 'df', desc: 'Free disk space.', win: 'This PC → drives', examples: [{ c: 'df -h', d: 'Disk usage, human-readable sizes' }] },
      { name: 'free', desc: 'Memory (RAM) usage.', win: 'Task Manager → Memory', examples: [{ c: 'free -h', d: 'RAM and swap' }] },
      { name: 'lscpu / lsblk', desc: 'CPU details; disks and partitions.', examples: [{ c: 'lscpu', d: 'CPU model and cores' }, { c: 'lsblk', d: 'Disks and partitions' }] },
      { name: 'uptime / date', desc: 'How long the system has been on; the date and time.', examples: [{ c: 'uptime', d: 'Time since boot and load' }, { c: 'date', d: 'Current date and time' }] },
      { name: 'whoami / id', desc: 'Who you are logged in as, and your groups.', win: 'whoami', examples: [{ c: 'whoami', d: 'Your user name' }, { c: 'id', d: 'User id and groups (wheel = may use sudo)' }] },
    ],
  },
  {
    id: 'procs',
    title: 'Processes',
    blurb: 'Running programs, and how to stop them.',
    entries: [
      { name: 'btop / htop', desc: 'Live task manager in the terminal. q quits.', win: 'Task Manager (Ctrl+Shift+Esc)', examples: [{ c: 'btop', d: 'Graphs, processes, memory' }, { c: 'htop', d: 'Classic process viewer' }] },
      { name: 'ps', desc: 'List processes.', win: 'tasklist', examples: [{ c: 'ps aux', d: 'Every process' }, { c: 'ps aux | grep firefox', d: 'Find one program' }] },
      { name: 'kill / killall', desc: 'Stop a process by PID, or by name.', win: 'taskkill', danger: true, examples: [{ c: 'pgrep firefox', d: 'Get the PID of a program' }, { c: 'killall firefox', d: 'Close every Firefox window' }] },
      { name: 'Ctrl+C', desc: 'Stop the command that is running in the terminal right now.', examples: [{ c: 'ping archlinux.org', d: 'Runs forever. Press Ctrl+C to stop it' }] },
    ],
  },
  {
    id: 'services',
    title: 'Services & logs (systemd)',
    blurb: 'Background services and the system journal.',
    entries: [
      { name: 'systemctl status', desc: 'Is a service running?', win: 'services.msc', examples: [{ c: 'systemctl status NetworkManager', d: 'Status of the network service' }] },
      { name: 'systemctl start / stop / restart', desc: 'Control a service right now.', danger: true, examples: [{ c: 'sudo systemctl start bluetooth', d: 'Start a service' }, { c: 'sudo systemctl restart NetworkManager', d: 'Restart a service' }] },
      { name: 'systemctl enable / disable', desc: 'Start a service automatically at boot (or not). --now also starts it.', examples: [{ c: 'sudo systemctl enable --now bluetooth', d: 'Enable and start in one go' }] },
      { name: 'journalctl', desc: 'Read the system log.', win: 'Event Viewer', examples: [{ c: 'journalctl -b', d: 'Everything since this boot' }, { c: 'journalctl -u NetworkManager', d: 'Logs of one service' }] },
      { name: 'reboot / poweroff', desc: 'Restart or shut down.', win: 'shutdown /r · shutdown /s', danger: true, examples: [{ c: 'reboot', d: 'Restart' }, { c: 'poweroff', d: 'Shut down' }] },
    ],
  },
  {
    id: 'net',
    title: 'Network',
    blurb: 'Connections, addresses and downloads.',
    entries: [
      { name: 'ip a', desc: 'Your network interfaces and IP addresses.', win: 'ipconfig', examples: [{ c: 'ip a', d: 'All interfaces' }] },
      { name: 'ping', desc: 'Is a host reachable? Ctrl+C stops it.', win: 'ping', examples: [{ c: 'ping -c 4 archlinux.org', d: 'Send 4 pings' }] },
      { name: 'nmcli', desc: 'NetworkManager from the terminal: Wi-Fi and connections.', win: 'netsh wlan', examples: [{ c: 'nmcli device wifi list', d: 'Nearby Wi-Fi networks' }, { c: 'nmcli connection show', d: 'Saved connections' }] },
      { name: 'curl / wget', desc: 'Fetch something from the web.', win: 'Invoke-WebRequest', note: 'wget is not installed yet: run sudo pacman -S wget first.', examples: [{ c: 'curl wttr.in', d: 'Weather in your terminal' }, { c: 'wget https://example.com/file.zip', d: 'Download a file' }] },
      { name: 'ssh', desc: 'Log in to another machine securely.', win: 'ssh / PuTTY', examples: [{ c: 'ssh user@server', d: 'Connect to a server' }] },
    ],
  },
  {
    id: 'perm',
    title: 'Users & permissions',
    blurb: 'Who may read, write and run what.',
    entries: [
      { name: 'sudo', desc: 'Run one command as the administrator (root). Password: arch.', win: 'Run as administrator', examples: [{ c: 'sudo pacman -Syu', d: 'Admin rights for one command' }, { c: 'sudo -i', d: 'A root shell (exit to leave)' }] },
      { name: 'chmod', desc: 'Change permissions. +x makes a script runnable.', examples: [{ c: 'chmod +x Downloads/hello.sh', d: 'Allow running a script' }, { c: './Downloads/hello.sh', d: 'Then run it' }, { c: 'chmod 600 notes.txt', d: 'Only you may read and write it' }] },
      { name: 'ls -l (reading permissions)', desc: 'rwx = read, write, execute, shown for owner, group and others.', examples: [{ c: 'ls -l', d: 'e.g. -rw-r--r-- means you can write, others only read' }] },
      { name: 'passwd', desc: 'Change your password.', examples: [{ c: 'passwd', d: 'Change the password for arch' }] },
    ],
  },
  {
    id: 'hypr',
    title: 'Hyprland',
    blurb: 'Control the desktop from the terminal. Keyboard shortcuts: press ALT+/ or F1.',
    entries: [
      { name: 'hyprctl clients', desc: 'List open windows.', examples: [{ c: 'hyprctl clients', d: 'Windows, their class and workspace' }] },
      { name: 'hyprctl dispatch', desc: 'Do anything a keybind can do.', examples: [{ c: 'hyprctl dispatch workspace 3', d: 'Go to workspace 3' }, { c: 'hyprctl dispatch exec firefox', d: 'Launch an app' }] },
      { name: 'hyprctl reload', desc: 'Re-read hyprland.conf after you edit it.', examples: [{ c: 'hyprctl reload', d: 'Apply config changes' }, { c: 'hyprctl keyword general:gaps_out 30', d: 'Change one setting live (until reload)' }] },
      { name: 'hyprctl binds', desc: 'Every keybind from your config.', examples: [{ c: 'hyprctl binds', d: 'List keybinds' }] },
      { name: 'rice', desc: 'Change the whole look of the desktop. An Archland helper; ALT+G opens the gallery.', examples: [{ c: 'rice list', d: 'Every look' }, { c: 'rice apply nord', d: 'Switch to one' }, { c: 'rice undo', d: 'Go back' }, { c: 'rice export nord', d: 'Print a config for a real machine' }] },
      { name: 'notify-send', desc: 'Show a desktop notification.', examples: [{ c: 'notify-send "Hello" "from the terminal"', d: 'Pop a notification' }] },
      { name: 'hyprlock', desc: 'Lock the screen (password: arch).', examples: [{ c: 'hyprlock', d: 'Lock now' }] },
    ],
  },
  {
    id: 'keys',
    title: 'Terminal keys',
    blurb: 'Keyboard tricks that save a lot of typing.',
    entries: [
      { name: 'Tab', desc: 'Complete a command, file or package name. Press twice to see choices.', examples: [{ c: 'cd Doc', d: 'Then press Tab' }] },
      { name: '↑ / ↓', desc: 'Previous / next command from history.', examples: [] },
      { name: 'Ctrl+C', desc: 'Stop the running command (not copy!).', examples: [] },
      { name: 'Ctrl+Shift+C / Ctrl+Shift+V', desc: 'Copy / paste in the terminal.', examples: [] },
      { name: 'Ctrl+L', desc: 'Clear the screen.', examples: [] },
      { name: 'Ctrl+A / Ctrl+E', desc: 'Jump to the start / end of the line.', examples: [] },
      { name: 'Ctrl+U / Ctrl+K / Ctrl+W', desc: 'Delete to the start of the line / to the end / the previous word.', examples: [] },
      { name: 'Ctrl+D', desc: 'Close the shell (same as exit).', examples: [] },
    ],
  },
]

/** Windows → Linux quick translation table. */
export const WIN_MAP: [string, string, string][] = [
  ['dir', 'ls -la', 'List files'],
  ['cd', 'pwd', 'Where am I?'],
  ['copy', 'cp', 'Copy'],
  ['move / ren', 'mv', 'Move or rename'],
  ['del', 'rm', 'Delete (permanent)'],
  ['type', 'cat', 'Print a file'],
  ['cls', 'clear', 'Clear the screen'],
  ['findstr', 'grep', 'Search text'],
  ['where', 'which', 'Find a program'],
  ['ipconfig', 'ip a', 'IP addresses'],
  ['tasklist', 'ps aux', 'Running programs'],
  ['taskkill /im x', 'killall x', 'Stop a program'],
  ['systeminfo', 'fastfetch', 'System summary'],
  ['notepad', 'nano', 'Text editor'],
  ['winget install x', 'sudo pacman -S x', 'Install software'],
  ['services.msc', 'systemctl', 'Services'],
  ['Event Viewer', 'journalctl', 'System logs'],
  ['shutdown /s', 'poweroff', 'Shut down'],
  ['C:\\Users\\you', '/home/arch  (~)', 'Your home folder'],
  ['C:\\Program Files', '/usr/bin', 'Installed programs'],
  ['Run as admin', 'sudo', 'Admin rights'],
]

/** Find the entry for a command name (used by `tldr`). */
export function findEntry(cmd: string): { cat: RefCategory; entry: RefEntry } | null {
  const q = cmd.trim().toLowerCase()
  for (const cat of REF) {
    for (const entry of cat.entries) {
      const names = entry.name.toLowerCase().split(/\s*\/\s*|\s+/).filter(Boolean)
      if (entry.name.toLowerCase() === q || names[0] === q || names.includes(q)) return { cat, entry }
    }
  }
  return null
}
