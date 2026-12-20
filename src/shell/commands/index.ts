import type { Command } from '../types'
import { coreutils } from './coreutils'
import { system } from './system'
import { pacman, yay } from './pacman'
import { hypr } from './hypr'
import { fun } from './fun'
import { tldr } from './tldr'

export const COMMANDS: Record<string, Command> = {
  ...coreutils,
  ...system,
  ...hypr,
  ...fun,
  tldr,
  pacman,
  yay,
}
