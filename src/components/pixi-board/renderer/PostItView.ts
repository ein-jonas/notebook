import { Container, Graphics, Rectangle, Text, TextStyle } from 'pixi.js'

import type { PostIt } from '@/types/board'

export const POST_IT_SIZE = 210

export class PostItView extends Container {
  readonly noteId: string
  private readonly background = new Graphics()
  private readonly selection = new Graphics()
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

  constructor(note: PostIt) {
    super()
    this.noteId = note.id
    this.eventMode = 'none'
    this.hitArea = new Rectangle(0, 0, POST_IT_SIZE, POST_IT_SIZE)
    this.title.position.set(22, 28)
    this.status.position.set(22, 181)
    this.priority.anchor.set(0.5)
    this.priority.position.set(187, 22)
    this.addChild(this.background, this.title, this.status, this.priority, this.selection)
    this.update(note)
  }

  update(note: PostIt) {
    this.position.set(note.position.x, note.position.y)
    this.title.text = note.title
    this.status.text =
      note.status === 'done'
        ? 'ERLEDIGT'
        : note.status === 'in-progress'
          ? 'LÄUFT'
          : note.status === 'open'
            ? 'OFFEN'
            : ''
    this.priority.text = note.priority === 'high' ? '!' : note.priority === 'low' ? '↓' : ''
    this.background
      .clear()
      .rect(0, 0, POST_IT_SIZE, POST_IT_SIZE)
      .fill({ color: note.color })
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
    this.title.visible = !editing
  }

  containsPoint(x: number, y: number) {
    return x >= this.x && x <= this.x + POST_IT_SIZE && y >= this.y && y <= this.y + POST_IT_SIZE
  }
}
