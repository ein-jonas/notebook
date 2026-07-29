import { Graphics } from 'pixi.js'

import type { Point } from './types'

export class SelectionLayer extends Graphics {
  constructor() {
    super()
    this.eventMode = 'none'
  }

  drawSelection(start: Point, end: Point) {
    const x = Math.min(start.x, end.x)
    const y = Math.min(start.y, end.y)
    const width = Math.abs(end.x - start.x)
    const height = Math.abs(end.y - start.y)
    this.clear()
      .rect(x, y, width, height)
      .fill({ color: 0x5278ff, alpha: 0.08 })
      .stroke({ color: 0x5278ff, width: 1.5, alpha: 0.9 })
  }

  hide() {
    this.clear()
  }
}
