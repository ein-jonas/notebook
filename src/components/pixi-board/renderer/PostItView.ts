import { Assets, Container, Graphics, Rectangle, Sprite, Text, TextStyle } from 'pixi.js'

import { POST_IT_SIZE } from '@/constants/boardLayout'
import type { NoteColor, NoteStatus, PostIt } from '@/types/board'

function clampColorChannel(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function getStatusColor(color: NoteColor, status: NoteStatus) {
  const channels = color
    .slice(1)
    .match(/.{2}/g)!
    .map((channel) => Number.parseInt(channel, 16))

  if (status === 'done') {
    return channels.reduce(
      (result, channel) => result * 256 + clampColorChannel(channel + (255 - channel) * 0.86),
      0,
    )
  }

  if (status === 'in-progress') {
    const midpoint = (Math.max(...channels) + Math.min(...channels)) / 2
    return channels.reduce(
      (result, channel) => result * 256 + clampColorChannel(midpoint + (channel - midpoint) * 1.65),
      0,
    )
  }

  return Number.parseInt(color.slice(1), 16)
}

export class PostItView extends Container {
  readonly noteId: string
  private readonly background = new Graphics()
  private readonly selection = new Graphics()
  private readonly image = new Sprite()
  private readonly title = new Text({
    text: '',
    style: new TextStyle({
      fill: 0x2c2b27,
      fontFamily: 'Manrope, system-ui, sans-serif',
      fontSize: 24,
      fontWeight: '700',
      lineHeight: 28,
      wordWrap: true,
      wordWrapWidth: 166,
      breakWords: true,
    }),
  })
  private readonly status = new Text({
    text: '',
    style: new TextStyle({
      fill: 0x4b4a44,
      fontFamily: 'DM Sans, system-ui, sans-serif',
      fontSize: 11,
      fontWeight: '700',
    }),
  })
  private readonly priority = new Text({
    text: '',
    style: new TextStyle({
      fill: 0x2c2b27,
      fontFamily: 'Manrope, system-ui, sans-serif',
      fontSize: 24,
      fontWeight: '800',
    }),
  })
  private imageSource: string | undefined
  private editing = false

  constructor(note: PostIt) {
    super()
    this.noteId = note.id
    this.eventMode = 'none'
    this.hitArea = new Rectangle(0, 0, POST_IT_SIZE, POST_IT_SIZE)
    this.title.position.set(22, 28)
    this.status.position.set(22, 181)
    this.priority.anchor.set(0.5)
    this.priority.position.set(187, 22)
    this.addChild(
      this.background,
      this.image,
      this.title,
      this.status,
      this.priority,
      this.selection,
    )
    this.update(note)
  }

  update(note: PostIt) {
    this.position.set(note.position.x, note.position.y)
    this.title.text = note.title
    this.updateImage(note.imageDataUrl)
    this.status.text =
      note.status === 'done' ? 'ERLEDIGT' : note.status === 'in-progress' ? 'LÄUFT' : ''
    this.priority.text = note.priority === 'high' ? '!' : note.priority === 'low' ? '↓' : ''
    this.background
      .clear()
      .rect(0, 0, POST_IT_SIZE, POST_IT_SIZE)
      .fill({ color: getStatusColor(note.color, note.status) })
      .moveTo(0, POST_IT_SIZE)
      .lineTo(POST_IT_SIZE, POST_IT_SIZE)
      .stroke({ color: 0x000000, alpha: 0.06, width: 2 })
  }

  setSelected(selected: boolean) {
    this.selection.clear()
    if (selected) {
      this.selection
        .rect(-5, -5, POST_IT_SIZE + 10, POST_IT_SIZE + 10)
        .stroke({ color: 0x5278ff, width: 3 })
    }
  }

  setEditing(editing: boolean) {
    this.editing = editing
    this.title.visible = !editing && !this.imageSource
  }

  containsPoint(x: number, y: number) {
    return x >= this.x && x <= this.x + POST_IT_SIZE && y >= this.y && y <= this.y + POST_IT_SIZE
  }

  private updateImage(source: string | undefined) {
    if (source === this.imageSource) return
    this.imageSource = source
    this.image.visible = false
    this.title.visible = !this.editing && !source
    if (!source) return

    const requestedSource = source
    void Assets.load(source).then((texture) => {
      if (this.destroyed || this.imageSource !== requestedSource) return
      this.image.texture = texture
      const maxWidth = POST_IT_SIZE - 24
      const maxHeight = POST_IT_SIZE - 48
      const scale = Math.min(maxWidth / texture.width, maxHeight / texture.height)
      this.image.width = texture.width * scale
      this.image.height = texture.height * scale
      this.image.position.set(
        (POST_IT_SIZE - this.image.width) / 2,
        12 + (maxHeight - this.image.height) / 2,
      )
      this.image.visible = true
    })
  }
}
