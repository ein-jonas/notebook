import { Ticker } from 'pixi.js'

type FrameCallback = (deltaTime: number) => void

export class RenderLoop {
  private static instance: RenderLoop | null = null
  private readonly callbacks = new Set<FrameCallback>()
  private readonly ticker = new Ticker()

  private constructor() {
    this.ticker.maxFPS = 60
    this.ticker.add((ticker) => {
      this.callbacks.forEach((callback) => callback(ticker.deltaMS))
    })
  }

  static getInstance() {
    RenderLoop.instance ??= new RenderLoop()
    return RenderLoop.instance
  }

  add(callback: FrameCallback) {
    this.callbacks.add(callback)
    if (!this.ticker.started) this.ticker.start()
  }

  remove(callback: FrameCallback) {
    this.callbacks.delete(callback)
    if (this.callbacks.size === 0) this.ticker.stop()
  }
}
