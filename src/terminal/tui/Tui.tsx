import type { TuiSpec } from '../../shell/types'
import { Editor } from './Editor'
import { Pager } from './Pager'
import { Btop } from './Btop'
import { Htop } from './Htop'
import { Matrix, Train } from './Fun'

export type TuiProps = {
  registerKeys: (fn: (e: React.KeyboardEvent) => void) => void
  onExit: () => void
  cols: () => number
}

export function Tui({ spec, ...p }: TuiProps & { spec: TuiSpec }) {
  switch (spec.type) {
    case 'nano': return <Editor {...p} path={spec.path} root={spec.root} vim={!!spec.vim} />
    case 'pager': return <Pager {...p} title={spec.title} text={spec.text} />
    case 'btop': return <Btop {...p} />
    case 'htop': return <Htop {...p} />
    case 'cmatrix': return <Matrix {...p} />
    case 'sl': return <Train {...p} />
  }
}
