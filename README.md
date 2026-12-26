# Archland

**Practise Arch Linux and Hyprland in your browser, without installing anything.**

Archland is a simulated Arch Linux desktop for people coming from Windows. You get a tiling window manager, a working terminal and guided missions, and nothing you do can touch your real computer.

### [Open Archland →](https://try-archland.vercel.app)

Log in with username `arch` and password `arch`. It works best in a desktop browser with a keyboard.

![The Archland desktop with fastfetch, btop and the file manager tiled side by side](docs/screenshots/desktop.webp)

## What you can do

- **Use a tiling desktop.** Open, move, resize and float windows across workspaces with Hyprland's keyboard shortcuts.
- **Work in a real-feeling terminal.** The bash-like shell has pipes, redirection, history and permissions, on a virtual file system that remembers your files.
- **Install software.** `pacman` and `yay` search, install and remove packages from a simulated repository.
- **Run familiar tools.** `nano`, `vim`, `btop`, `htop`, `systemctl`, `hyprctl`, `man`, `fastfetch` and more.
- **Edit the actual config.** Change `~/.config/hypr/hyprland.conf` and the desktop follows: keybinds, gaps, borders, colours.
- **Go fullscreen.** In Chrome, Edge and Opera, fullscreen mode can also send keys such as Alt+Tab to the sandbox. Press Esc to get your keyboard back.

### Learn as you go

36 missions check themselves as you complete them, and each says what you would do on Windows where that helps. The command reference has 82 searchable entries, and **Try** types an example into the terminal for you.

![The Tutor's first mission next to the searchable command reference](docs/screenshots/learn.webp)

### Make it yours

"Ricing" means customising your desktop. The Rice Gallery has 10 ready-made looks you can apply and undo in one click, or you can mix 10 colour themes, 4 bar styles and 10 wallpapers. `rice export <name>` prints a starting config for a real Hyprland machine.

![The Rice Gallery showing ten desktop looks](docs/screenshots/gallery.webp)

| Warm Terminal (Gruvbox) | Fjord (Nord) |
|---|---|
| ![Warm Terminal look](docs/screenshots/rice-gruvbox.webp) | ![Fjord look](docs/screenshots/rice-nord.webp) |
| **Rosé Evening (Rosé Pine)** | **Daylight (Catppuccin Latte)** |
| ![Rosé Evening look](docs/screenshots/rice-rose.webp) | ![Daylight look](docs/screenshots/rice-latte.webp) |

Prefer sliders? Settings writes to the same config file you can edit by hand.

![hyprland.conf open in nano beside the Settings app](docs/screenshots/config.webp)

## Shortcuts to start with

| Keys | Action |
|---|---|
| `Alt` + `Q` | Open a terminal |
| `Alt` + `R` | App launcher |
| `Alt` + `E` | File manager |
| `Alt` + `C` | Close the window |
| `Alt` + `1`–`9` | Switch workspace |
| `Alt` + arrows | Move focus |
| `Alt` + `T` | Tutor |
| `Alt` + `G` | Rice Gallery |
| `F1` | Command reference |
| `Alt` + `/` | All shortcuts |

Real Hyprland setups usually use the Windows key. Archland uses Alt because Windows keeps that key for itself.

## Your data

There are no accounts and no analytics code. Files, settings and progress stay in your browser's local storage. To move them to another browser, export a backup from **Settings → About & Sandbox**. Fonts load from Google Fonts.

## Run it locally

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+.

```bash
git clone https://github.com/iamthoufic/hyprland-arch-playground.git
cd hyprland-arch-playground
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check types |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Serve that build locally |

Built with React, TypeScript, Vite and Zustand. It is a static site with no backend.

```text
src/
├── apps/       Tutor, Rice Gallery, Settings, file manager and other windows
├── desktop/    Window tiling, bar, launcher, lock screen
├── lib/        File system, config parser, themes, packages, saved state
├── screens/    Boot, login and shutdown
├── shell/      Shell parser and commands
└── terminal/   Terminal, editors and system monitors
```

## Limits

This is a simulation for practice, not a virtual machine. It does not run Linux programs, packages are not really downloaded, and commands cover common options rather than every flag.

## Credits

Colour palettes come from [Catppuccin](https://github.com/catppuccin/catppuccin), [Tokyo Night](https://github.com/folke/tokyonight.nvim), [Gruvbox](https://github.com/morhetz/gruvbox), [Nord](https://github.com/nordtheme/nord), [Rosé Pine](https://github.com/rose-pine/rose-pine-theme), [Dracula](https://github.com/dracula/dracula-theme), [Everforest](https://github.com/sainnhe/everforest) and [Kanagawa](https://github.com/rebelot/kanagawa.nvim). Icons are from [Lucide](https://lucide.dev), and fonts are Cascadia Code, JetBrains Mono and Inter.

Archland is an unofficial project. It is not affiliated with or endorsed by Arch Linux or Hyprland. All names and trademarks belong to their owners.

## Licence

[MIT](LICENSE) © 2026 Mohamed Thoufic
