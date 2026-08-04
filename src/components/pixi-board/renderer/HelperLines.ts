import { Graphics } from 'pixi.js'

import type { SnapLine } from './types'

export class HelperLines extends Graphics {
  constructor() {
    super()
    this.eventMode = 'none'
  }

  show(lines: SnapLine[]) {
    this.clear()
    lines.forEach((line) => {
      if (line.axis === 'x') {
        this.moveTo(line.value, line.from).lineTo(line.value, line.to)
      } else {
        this.moveTo(line.from, line.value).lineTo(line.to, line.value)
      }
    })
    this.stroke({ color: 0x5278ff, width: 1.5, alpha: 0.95 })
  }

  hide() {
    this.clear()
  }
}
