import { Graphics } from 'pixi.js'

const EXTENT = 12000

export class GridLayer extends Graphics {
  private gridSize = 28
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
    for (let value = -EXTENT; value <= EXTENT; value += this.gridSize) {
      this.moveTo(value, -EXTENT).lineTo(value, EXTENT)
      this.moveTo(-EXTENT, value).lineTo(EXTENT, value)
    }
    this.stroke({ color: 0xc8c3b6, alpha: 0.34, width: 1 })
    this.visible = this.visibleState
  }
}
