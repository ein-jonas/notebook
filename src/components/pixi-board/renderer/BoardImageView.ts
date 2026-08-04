import { Assets, Container, Graphics, Sprite } from 'pixi.js'

import type { BoardImage } from '@/types/board'

import type { Point } from './types'

export type ImageTransformHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate'

const HANDLE_SIZE = 14
const HIT_RADIUS = 13
const ROTATION_OFFSET = 38

export class BoardImageView extends Container {
  readonly imageId: string
  private readonly image = new Sprite()
  private readonly selection = new Graphics()
  private source = ''
  private imageWidth = 1
  private imageHeight = 1
  private selected = false

  constructor(boardImage: BoardImage) {
    super()
    this.imageId = boardImage.id
    this.eventMode = 'none'
    this.addChild(this.image, this.selection)
    this.update(boardImage)
  }

  update(boardImage: BoardImage) {
    this.setTransform(boardImage.position, boardImage.width, boardImage.height, boardImage.rotation)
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
    this.selected = selected
    this.drawSelection()
  }

  setPreview(position: Point, width: number, height: number, rotation: number) {
    this.setTransform(position, width, height, rotation)
  }

  containsPoint(point: Point) {
    const local = this.toLocalPoint(point)
    return local.x >= 0 && local.x <= this.imageWidth && local.y >= 0 && local.y <= this.imageHeight
  }

  findTransformHandle(point: Point): ImageTransformHandle | null {
    if (!this.selected) return null
    const local = this.toLocalPoint(point)
    const handles = this.handlePositions()
    return (
      (Object.entries(handles).find(
        ([, position]) => Math.hypot(local.x - position.x, local.y - position.y) <= HIT_RADIUS,
      )?.[0] as ImageTransformHandle | undefined) ?? null
    )
  }

  private setTransform(position: Point, width: number, height: number, rotation: number) {
    this.imageWidth = width
    this.imageHeight = height
    this.pivot.set(width / 2, height / 2)
    this.position.set(position.x + width / 2, position.y + height / 2)
    this.rotation = rotation
    this.image.width = width
    this.image.height = height
    this.drawSelection()
  }

  private toLocalPoint(point: Point) {
    const cosine = Math.cos(-this.rotation)
    const sine = Math.sin(-this.rotation)
    const dx = point.x - this.x
    const dy = point.y - this.y
    return {
      x: dx * cosine - dy * sine + this.imageWidth / 2,
      y: dx * sine + dy * cosine + this.imageHeight / 2,
    }
  }

  private handlePositions(): Record<ImageTransformHandle, Point> {
    const middleX = this.imageWidth / 2
    const middleY = this.imageHeight / 2
    return {
      nw: { x: 0, y: 0 },
      n: { x: middleX, y: 0 },
      ne: { x: this.imageWidth, y: 0 },
      e: { x: this.imageWidth, y: middleY },
      se: { x: this.imageWidth, y: this.imageHeight },
      s: { x: middleX, y: this.imageHeight },
      sw: { x: 0, y: this.imageHeight },
      w: { x: 0, y: middleY },
      rotate: { x: this.imageWidth + ROTATION_OFFSET, y: middleY },
    }
  }

  private drawSelection() {
    this.selection.clear()
    if (!this.selected) return
    this.selection
      .rect(-2, -2, this.imageWidth + 4, this.imageHeight + 4)
      .stroke({ color: 0x5278ff, width: 3 })
      .moveTo(this.imageWidth, this.imageHeight / 2)
      .lineTo(this.imageWidth + ROTATION_OFFSET, this.imageHeight / 2)
      .stroke({ color: 0x5278ff, width: 2 })

    Object.entries(this.handlePositions()).forEach(([handle, point]) => {
      if (handle === 'rotate') {
        this.selection
          .circle(point.x, point.y, HANDLE_SIZE / 2)
          .fill({ color: 0xffffff })
          .stroke({ color: 0x5278ff, width: 3 })
        return
      }
      this.selection
        .rect(point.x - HANDLE_SIZE / 2, point.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE)
        .fill({ color: 0xffffff })
        .stroke({ color: 0x5278ff, width: 2 })
    })
  }
}
