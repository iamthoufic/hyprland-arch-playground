const H = (s: string) => `\x1b[1m${s}\x1b[0m`
const U = (s: string) => `\x1b[4m${s}\x1b[0m`

function page(name: string, summary: string, synopsis: string, desc: string, opts: [string, string][], examples: [string, string][] = []) {
  let out = `${H('NAME')}\n       ${name} - ${summary}\n\n${H('SYNOPSIS')}\n       ${synopsis}\n\n${H('DESCRIPTION')}\n`
  out += desc.split('\n').map((l) => '       ' + l).join('\n') + '\n\n'
  if (opts.length) {
    out += `${H('OPTIONS')}\n`
    for (const [o, d] of opts) out += `       ${H(o)}\n              ${d}\n\n`
  }
  if (examples.length) {
    out += `${H('EXAMPLES')}\n`
    for (const [e, d] of examples) out += `       ${H(e)}\n              ${d}\n\n`
  }
  out += `${H('SEE ALSO')}\n       help(1), man(1)\n\n${'Archland'.padEnd(30)}2024-12${''.padStart(25)}${name.toUpperCase()}(1)\n`
  return out
}

export const MAN_PAGES: Record<string, string> = {
  ls: page('ls', 'list directory contents', `${H('ls')} [${U('OPTION')}]... [${U('FILE')}]...`, 'List information about the FILEs (the current directory by default).\nEntries are sorted alphabetically. Names starting with a dot are hidden.\nColours: blue = directory, green = executable, cyan = link, magenta = image.', [
    ['-a, --all', 'do not ignore entries starting with .'],
    ['-A', 'like -a, but without . and ..'],
    ['-l', 'use a long listing format (permissions, owner, size, date)'],
    ['-h', 'with -l, print sizes like 1K 234M 2G'],
    ['-t', 'sort by time, newest first'],
    ['-S', 'sort by file size, largest first'],
    ['-r', 'reverse order while sorting'],
    ['-R', 'list subdirectories recursively'],
    ['-1', 'list one file per line'],
  ], [['ls -la ~', 'everything in your home folder, with details'], ['ls -lhS /var/log', 'biggest log files first']]),
  cd: page('cd', 'change the shell working directory', `${H('cd')} [${U('DIR')}]`, 'Change the current directory to DIR. With no DIR, go to $HOME.\ncd is a shell builtin: it changes the shell itself, so sudo cannot run it.', [
    ['~', 'your home directory (/home/arch)'], ['..', 'the parent directory'], ['-', 'the previous directory'], ['/', 'the root of the file system'],
  ], [['cd ~/Documents', 'go into Documents'], ['cd ../..', 'go up two levels']]),
  pwd: page('pwd', 'print name of current/working directory', H('pwd'), 'Print the full path of the current directory.', []),
  mkdir: page('mkdir', 'make directories', `${H('mkdir')} [${U('OPTION')}]... ${U('DIRECTORY')}...`, 'Create the DIRECTORY(ies), if they do not already exist.', [['-p, --parents', 'no error if existing, make parent directories as needed'], ['-v', 'print a message for each created directory']], [['mkdir -p ~/projects/web/css', 'creates all three levels at once']]),
  rm: page('rm', 'remove files or directories', `${H('rm')} [${U('OPTION')}]... [${U('FILE')}]...`, 'Remove each FILE. By default rm does not remove directories.\nThere is no recycle bin in the terminal: removed files are gone.', [['-r, -R', 'remove directories and their contents recursively'], ['-f', 'ignore nonexistent files, never prompt'], ['-i', 'prompt before every removal'], ['-v', 'explain what is being done']], [['rm -r ~/Downloads/old-junk', 'delete a folder and everything in it']]),
  cp: page('cp', 'copy files and directories', `${H('cp')} [${U('OPTION')}]... ${U('SOURCE')}... ${U('DEST')}`, 'Copy SOURCE to DEST, or multiple SOURCE(s) to DIRECTORY.', [['-r, -R', 'copy directories recursively'], ['-v', 'explain what is being done']], [['cp notes.txt Documents/', 'copy into a folder'], ['cp -r Pictures Pictures-backup', 'copy a whole folder']]),
  mv: page('mv', 'move (rename) files', `${H('mv')} [${U('OPTION')}]... ${U('SOURCE')}... ${U('DEST')}`, 'Rename SOURCE to DEST, or move SOURCE(s) to DIRECTORY.', [['-v', 'explain what is being done']], [['mv old.txt new.txt', 'rename a file'], ['mv ~/Downloads/wallpaper.png ~/Pictures/', 'move into another folder']]),
  touch: page('touch', 'change file timestamps / create empty files', `${H('touch')} ${U('FILE')}...`, 'Update the modification time of each FILE. A FILE that does not exist is created empty.', []),
  cat: page('cat', 'concatenate files and print on the standard output', `${H('cat')} [${U('OPTION')}]... [${U('FILE')}]...`, 'Print the contents of FILE(s).', [['-n', 'number all output lines']], [['cat /etc/os-release', 'show which OS this is'], ['cat a.txt b.txt > both.txt', 'join two files']]),
  echo: page('echo', 'display a line of text', `${H('echo')} [${U('OPTION')}]... [${U('STRING')}]...`, 'Print the STRING(s). Combine with > to write files.', [['-n', 'do not output the trailing newline'], ['-e', 'enable interpretation of backslash escapes (\\n, \\t)']], [['echo "hello arch" > hello.txt', 'create a file with text'], ['echo "more" >> hello.txt', 'append a line']]),
  grep: page('grep', 'print lines that match patterns', `${H('grep')} [${U('OPTION')}...] ${U('PATTERNS')} [${U('FILE')}...]`, 'Search for PATTERNS (regular expressions) in each FILE, or in the\noutput of another command when used after a pipe |.', [['-i', 'ignore case'], ['-v', 'invert match: show lines that do NOT match'], ['-n', 'prefix each line with its line number'], ['-c', 'only print a count of matching lines'], ['-r', 'search folders recursively'], ['-l', 'only print names of files with matches']], [['grep -i hypr ~/.bashrc', 'case-insensitive search'], ['pacman -Q | grep hypr', 'filter another command\'s output']]),
  find: page('find', 'search for files in a directory hierarchy', `${H('find')} [${U('starting-point')}...] [${U('expression')}]`, 'Walk the directory tree and print matching paths.', [['-name PATTERN', 'base name matches shell pattern (use quotes: "*.txt")'], ['-iname PATTERN', 'like -name, case-insensitive'], ['-type f|d', 'only files / only directories'], ['-maxdepth N', 'descend at most N levels']], [['find ~ -name "*.txt"', 'every text file in your home']]),
  chmod: page('chmod', 'change file mode bits', `${H('chmod')} ${U('MODE')} ${U('FILE')}...`, 'Change permissions. Symbolic: [ugoa][+-=][rwx]. Octal: 3 digits\nfor user/group/others, where r=4 w=2 x=1.', [], [['chmod +x script.sh', 'make a script executable, then run ./script.sh'], ['chmod 644 notes.txt', 'rw for you, read-only for others']]),
  sudo: page('sudo', 'execute a command as another user', `${H('sudo')} ${U('command')} [${U('args')}]`, 'Run a command as root (the administrator). You will be asked for\nYOUR password. Nothing is shown while you type it: that is normal.\nThe password in this sandbox is: arch\nAfter a successful sudo, you are not asked again for 5 minutes.', [['-i', 'start an interactive root shell (exit with "exit")'], ['-k', 'forget the cached password']], [['sudo pacman -Syu', 'update the system'], ['echo hi | sudo tee /etc/motd', 'write a root-owned file (sudo echo > file does NOT work, since the redirect runs as you)']]),
  pacman: page('pacman', 'package manager utility', `${H('pacman')} <${U('operation')}> [${U('options')}] [${U('targets')}]`, "Arch Linux's package manager. Installs, removes and updates software\nfrom the official repositories (core, extra). Changes need root (sudo).", [
    ['-S pkg', 'install (sync) package(s)'], ['-Sy', 'refresh the package database'], ['-Syu', 'refresh the database and upgrade every package (do this often!)'],
    ['-Ss word', 'search the repositories'], ['-Si pkg', 'show info about a repository package'], ['-R pkg', 'remove a package'],
    ['-Rns pkg', 'remove a package, its unneeded dependencies and its config files'], ['-Q', 'list installed packages'], ['-Qi pkg', 'info about an installed package'],
    ['-Ql pkg', 'list files owned by a package'], ['-Qe', 'list explicitly installed packages'], ['--noconfirm', 'do not ask for confirmation'], ['--needed', 'do not reinstall up-to-date packages'],
  ], [['sudo pacman -S fastfetch', 'install fastfetch'], ['pacman -Ss browser', 'look for browsers'], ['sudo pacman -Rns cowsay', 'uninstall cleanly']]),
  yay: page('yay', 'AUR helper and pacman wrapper', `${H('yay')} [${U('options')}] [${U('targets')}]`, 'Like pacman, but can also build packages from the AUR (Arch User\nRepository), a community collection of build scripts. Run yay as your\nnormal user (NOT with sudo): it asks for the password when needed.', [['-S pkg', 'install from the repos or the AUR'], ['-Ss word', 'search repos and AUR'], ['(no args)', 'same as yay -Syu: update everything, AUR included']], [['yay -S visual-studio-code-bin', 'install VS Code from the AUR']]),
  systemctl: page('systemctl', 'control the systemd system and service manager', `${H('systemctl')} [${U('OPTIONS')}...] ${U('COMMAND')} [${U('UNIT')}...]`, 'Manage services (background programs). "start" runs it now,\n"enable" makes it start at every boot. Use both with: enable --now', [
    ['status UNIT', 'show whether a service is running'], ['start | stop | restart UNIT', 'control a service now'], ['enable | disable UNIT', 'start (or not) at boot'],
    ['--now', 'with enable/disable: also start/stop it immediately'], ['list-units', 'list running units'], ['poweroff | reboot | suspend', 'power management'],
  ], [['systemctl status NetworkManager', 'is the network service running?'], ['sudo systemctl enable --now bluetooth', 'turn on bluetooth now and at boot']]),
  journalctl: page('journalctl', 'print log entries from the systemd journal', `${H('journalctl')} [${U('OPTIONS')}...]`, 'Show system logs.', [['-u UNIT', 'only the logs of one service'], ['-n N', 'only the last N lines'], ['-b', 'logs from this boot']]),
  hyprctl: page('hyprctl', 'control the Hyprland compositor', `${H('hyprctl')} [${U('-j')}] ${U('COMMAND')} [${U('args')}]`, 'Talk to the running Hyprland instance.', [
    ['clients', 'list open windows'], ['workspaces', 'list workspaces'], ['activewindow', 'the focused window'], ['monitors', 'list displays'],
    ['reload', 're-read ~/.config/hypr/hyprland.conf'], ['dispatch D ARG', 'run a dispatcher, e.g. dispatch workspace 3, dispatch exec kitty'],
    ['keyword KEY VALUE', 'change an option at runtime, e.g. keyword general:gaps_out 30'], ['binds', 'list keybindings'], ['-j', 'output JSON'],
  ], [['hyprctl dispatch movetoworkspace 2', 'send the focused window to workspace 2'], ['hyprctl keyword decoration:rounding 0', 'square corners until next reload']]),
  hyprland: `${H('NAME')}\n       hyprland.conf - Hyprland configuration (as simulated by Archland)\n\n${H('FILE')}\n       ~/.config/hypr/hyprland.conf    Edit it, save, then run: hyprctl reload\n\n${H('SECTIONS')}\n       ${H('general')} { gaps_in  gaps_out  border_size  col.active_border  col.inactive_border }\n              colors: rgba(RRGGBBAA) or several followed by an angle: rgba(..) rgba(..) 45deg\n       ${H('decoration')} { rounding  active_opacity  inactive_opacity  blur { enabled } }\n       ${H('animations')} { enabled = yes|no }\n       ${H('input')} { follow_mouse = 0|1 }\n       ${H('misc')} { wallpaper = 1-10  theme  bar  bar_position }   (sandbox-only options)\n\n${H('VARIABLES')}\n       $name = value       then use $name anywhere below\n       $mainMod = ALT       the modifier used by the keybinds\n\n${H('BINDS')}\n       bind = MODS, KEY, DISPATCHER, ARGS\n       e.g.  bind = $mainMod, Q, exec, kitty\n             bind = $mainMod SHIFT, 3, movetoworkspace, 3\n       KEY: a letter, a digit, RETURN, SPACE, SLASH, left/right/up/down\n       ${H('Dispatchers')}: exec, killactive, exit, togglefloating, fullscreen, togglesplit,\n                    workspace, movetoworkspace, movetoworkspacesilent, movefocus,\n                    movewindow, resizeactive\n\n${H('WINDOW RULES')}\n       windowrulev2 = float, class:^(org.gnome.Calculator)$\n\nArchland                                   HYPRLAND(5)\n`,
  nano: page('nano', "Nano's ANOther editor", `${H('nano')} [${U('FILE')}]`, 'A small, friendly terminal text editor. The shortcuts are listed at\nthe bottom of the screen; ^ means Ctrl.', [['Ctrl+O', 'write (save) the file'], ['Ctrl+X', 'exit (asks to save if modified)'], ['Ctrl+K', 'cut the current line'], ['Ctrl+U', 'paste'], ['Ctrl+W', 'search'], ['Ctrl+G', 'help']]),
  ps: page('ps', 'report a snapshot of the current processes', `${H('ps')} [${U('options')}]`, 'Show running processes.', [['aux', 'every process, with CPU and memory use']], [['ps aux | grep kitty', 'find the kitty process and its PID']]),
  kill: page('kill', 'send a signal to a process', `${H('kill')} [-9] ${U('pid')}...`, 'Ask a process to stop (SIGTERM), or force it with -9 (SIGKILL).\nFind the PID with ps aux or btop. See also killall <name>.', []),
  less: page('less', 'view a file one screen at a time', `${H('less')} ${U('FILE')}`, 'Scroll with arrows, PgUp/PgDn, Space. Quit with q. Search with /.', []),
  man: page('man', 'an interface to the system reference manuals', `${H('man')} ${U('page')}`, 'Show the manual page for a command. Quit with q.\nDocumented here: ls cd pwd mkdir rm cp mv touch cat echo grep find\nchmod sudo pacman yay systemctl journalctl hyprctl hyprland nano ps kill\nless man tree', []),
  tree: page('tree', 'list contents of directories in a tree-like format', `${H('tree')} [-a] [-L ${U('level')}] [${U('directory')}]`, 'Recursively show a directory as a tree.', [['-a', 'show hidden files'], ['-L N', 'max display depth']]),
}
MAN_PAGES.help = MAN_PAGES.man
