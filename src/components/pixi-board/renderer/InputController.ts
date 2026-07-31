import type { Point } from './types'

interface InputCallbacks {
  pointerPosition(point: Point): void
  primaryStart(
    point: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ): void
  primaryMove(
    point: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ): void
  primaryEnd(
    point: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ): void
  pan(delta: Point): void
  zoom(point: Point, delta: number): void
  doubleClick(point: Point): void
  textInput(value: string): void
}

export class InputController {
  private activePointer: number | null = null
  private mode: 'idle' | 'primary' | 'pan' = 'idle'
  private previousPoint: Point = { x: 0, y: 0 }

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: InputCallbacks,
  ) {
    canvas.tabIndex = 0
    canvas.addEventListener('pointerdown', this.handlePointerDown)
    canvas.addEventListener('pointermove', this.handlePointerMove)
    canvas.addEventListener('pointerup', this.handlePointerUp)
    canvas.addEventListener('pointercancel', this.handlePointerUp)
    canvas.addEventListener('wheel', this.handleWheel, { passive: false })
    canvas.addEventListener('dblclick', this.handleDoubleClick)
    canvas.addEventListener('contextmenu', this.preventContextMenu)
    canvas.addEventListener('keydown', this.handleKeyDown)
  }

  private getPoint(event: MouseEvent | PointerEvent | WheelEvent): Point {
    const bounds = this.canvas.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (this.activePointer !== null) return
    this.canvas.focus({ preventScroll: true })
    this.activePointer = event.pointerId
    this.previousPoint = this.getPoint(event)
    this.callbacks.pointerPosition(this.previousPoint)
    this.canvas.setPointerCapture(event.pointerId)

    if (event.button === 2) {
      this.mode = 'pan'
      this.canvas.style.cursor = 'grabbing'
      return
    }

    if (event.button === 0) {
      this.mode = 'primary'
      this.callbacks.primaryStart(this.previousPoint, {
        additive: event.ctrlKey || event.metaKey,
        duplicate: event.shiftKey,
        subtractive: event.altKey,
      })
    }
  }

  private handlePointerMove = (event: PointerEvent) => {
    const point = this.getPoint(event)
    this.callbacks.pointerPosition(point)
    if (event.pointerId !== this.activePointer) return
    if (this.mode === 'pan') {
      this.callbacks.pan({
        x: point.x - this.previousPoint.x,
        y: point.y - this.previousPoint.y,
      })
    } else if (this.mode === 'primary') {
      this.callbacks.primaryMove(point, {
        additive: event.ctrlKey || event.metaKey,
        duplicate: event.shiftKey,
        subtractive: event.altKey,
      })
    }
    this.previousPoint = point
  }

  private handlePointerUp = (event: PointerEvent) => {
    if (event.pointerId !== this.activePointer) return
    const point = this.getPoint(event)
    if (this.mode === 'primary') {
      this.callbacks.primaryEnd(point, {
        additive: event.ctrlKey || event.metaKey,
        duplicate: event.shiftKey,
        subtractive: event.altKey,
      })
    }
    this.mode = 'idle'
    this.activePointer = null
    this.canvas.style.cursor = 'default'
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId)
    }
  }

  private handleWheel = (event: WheelEvent) => {
    event.preventDefault()
    if (event.ctrlKey) {
      this.callbacks.zoom(this.getPoint(event), event.deltaY * 4)
      return
    }

    const isDiscreteMouseWheel =
      event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
      (Math.abs(event.deltaX) < 0.01 && Math.abs(event.deltaY) >= 40)

    if (isDiscreteMouseWheel) {
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 32
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? 240
            : 1
      this.callbacks.zoom(this.getPoint(event), event.deltaY * unit)
      return
    }

    this.callbacks.pan({
      x: -event.deltaX,
      y: -event.deltaY,
    })
  }

  private handleDoubleClick = (event: MouseEvent) => {
    if (event.button === 0) this.callbacks.doubleClick(this.getPoint(event))
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1) return
    event.preventDefault()
    event.stopPropagation()
    this.callbacks.textInput(event.key)
  }

  private preventContextMenu = (event: MouseEvent) => event.preventDefault()

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown)
    this.canvas.removeEventListener('pointermove', this.handlePointerMove)
    this.canvas.removeEventListener('pointerup', this.handlePointerUp)
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp)
    this.canvas.removeEventListener('wheel', this.handleWheel)
    this.canvas.removeEventListener('dblclick', this.handleDoubleClick)
    this.canvas.removeEventListener('contextmenu', this.preventContextMenu)
    this.canvas.removeEventListener('keydown', this.handleKeyDown)
  }
}
