import { Container, Graphics, Rectangle, Text, TextStyle } from 'pixi.js'

import { POST_IT_SIZE } from '@/constants/boardLayout'

import type { Point, StackRenderData } from './types'

export class StackView extends Container {
  readonly stackId: string
  private readonly background = new Graphics()
  private readonly title = new Text({
    text: '',
    style: new TextStyle({
      fill: 0x2c2b27,
      fontFamily: 'Manrope, system-ui, sans-serif',
      fontSize: 22,
      fontWeight: '750',
      wordWrap: true,
      wordWrapWidth: 150,
    }),
  })
  private readonly count = new Text({
    text: '',
    style: new TextStyle({
      fill: 0x5278ff,
      fontFamily: 'DM Sans, system-ui, sans-serif',
      fontSize: 13,
      fontWeight: '800',
    }),
  })

  constructor(stack: StackRenderData) {
    super()
    this.stackId = stack.id
    this.eventMode = 'none'
    this.hitArea = new Rectangle(-8, -8, POST_IT_SIZE + 16, POST_IT_SIZE + 16)
    this.title.position.set(24, 34)
    this.count.position.set(24, 170)
    this.addChild(this.background, this.title, this.count)
    this.update(stack)
  }

  update(stack: StackRenderData) {
    this.position.set(stack.position.x, stack.position.y)
    this.title.text = stack.title
    this.count.text = `${stack.count} ${stack.count === 1 ? 'Karte' : 'Karten'}`
    this.background
      .clear()
      .roundRect(10, 10, POST_IT_SIZE, POST_IT_SIZE, 5)
      .fill({ color: 0xd7ddea })
      .roundRect(5, 5, POST_IT_SIZE, POST_IT_SIZE, 5)
      .fill({ color: 0xe6e9f2 })
      .roundRect(0, 0, POST_IT_SIZE, POST_IT_SIZE, 5)
      .fill({ color: 0xf8f8fb })
      .stroke({ color: 0x5278ff, alpha: 0.45, width: 2 })
  }

  containsPoint(point: Point) {
    return (
      point.x >= this.x &&
      point.x <= this.x + POST_IT_SIZE + 10 &&
      point.y >= this.y &&
      point.y <= this.y + POST_IT_SIZE + 10
    )
  }
}
