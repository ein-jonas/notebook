import { Graphics } from 'pixi.js'

import { GRID_SIZE } from '@/constants/boardLayout'

const EXTENT = 12000
const GRID_SUBDIVISIONS = 10

export class GridLayer extends Graphics {
  private gridSize = GRID_SIZE
  private visibleState = true

  constructor() {
    super()
    this.eventMode = 'none'
    this.redraw()
  }

  setVisible(visible: boolean) {
    this.visibleState = visible
    this.visible = visible
  }

  setGridSize(size: number) {
    this.gridSize = size
    this.redraw()
  }

  get size() {
    return this.gridSize
  }

  private redraw() {
    this.clear()
    const minorSize = this.gridSize / GRID_SUBDIVISIONS
    const minorStart = -Math.ceil(EXTENT / minorSize) * minorSize
    for (let value = minorStart; value <= EXTENT; value += minorSize) {
      this.moveTo(value, -EXTENT).lineTo(value, EXTENT)
      this.moveTo(-EXTENT, value).lineTo(EXTENT, value)
    }
    this.stroke({ color: 0xc8c3b6, alpha: 0.2, width: 1 })

    const gridStart = -Math.ceil(EXTENT / this.gridSize) * this.gridSize
    for (let value = gridStart; value <= EXTENT; value += this.gridSize) {
      this.moveTo(value, -EXTENT).lineTo(value, EXTENT)
      this.moveTo(-EXTENT, value).lineTo(EXTENT, value)
    }
    this.stroke({ color: 0xb8b09f, alpha: 0.46, width: 1 })
    this.visible = this.visibleState
  }
}
