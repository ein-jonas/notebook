import { Assets, Container, Graphics, Sprite } from 'pixi.js'

import type { BoardImage } from '@/types/board'

import type { Point } from './types'

const HANDLE_SIZE = 18

export class BoardImageView extends Container {
  readonly imageId: string
  private readonly image = new Sprite()
  private readonly selection = new Graphics()
  private source = ''
  private imageWidth = 1
  private imageHeight = 1

  constructor(boardImage: BoardImage) {
    super()
    this.imageId = boardImage.id
    this.eventMode = 'none'
    this.addChild(this.image, this.selection)
    this.update(boardImage)
  }

  update(boardImage: BoardImage) {
    this.position.set(boardImage.position.x, boardImage.position.y)
    this.imageWidth = boardImage.width
    this.imageHeight = boardImage.height
    this.image.width = boardImage.width
    this.image.height = boardImage.height
    if (this.source === boardImage.imageDataUrl) return
    this.source = boardImage.imageDataUrl
    this.image.visible = false
    const requestedSource = this.source
    void Assets.load(requestedSource).then((texture) => {
      if (this.destroyed || this.source !== requestedSource) return
      this.image.texture = texture
      this.image.width = this.imageWidth
      this.image.height = this.imageHeight
      this.image.visible = true
    })
  }

  setSelected(selected: boolean) {
    this.selection.clear()
    if (!selected) return
    this.selection
      .rect(-3, -3, this.imageWidth + 6, this.imageHeight + 6)
      .stroke({ color: 0x5278ff, width: 3 })
      .rect(
        this.imageWidth - HANDLE_SIZE / 2,
        this.imageHeight - HANDLE_SIZE / 2,
        HANDLE_SIZE,
        HANDLE_SIZE,
      )
      .fill({ color: 0x5278ff })
      .stroke({ color: 0xffffff, width: 2 })
  }

  setPreviewSize(width: number, height: number) {
    this.imageWidth = width
    this.imageHeight = height
    this.image.width = width
    this.image.height = height
    this.setSelected(true)
  }

  containsPoint(point: Point) {
    return (
      point.x >= this.x &&
      point.x <= this.x + this.imageWidth &&
      point.y >= this.y &&
      point.y <= this.y + this.imageHeight
    )
  }

  containsResizeHandle(point: Point) {
    return (
      point.x >= this.x + this.imageWidth - HANDLE_SIZE &&
      point.x <= this.x + this.imageWidth + HANDLE_SIZE &&
      point.y >= this.y + this.imageHeight - HANDLE_SIZE &&
      point.y <= this.y + this.imageHeight + HANDLE_SIZE
    )
  }
}
