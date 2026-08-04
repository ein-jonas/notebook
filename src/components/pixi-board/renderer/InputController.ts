import type { Point } from './types'

const WHEEL_SESSION_TIMEOUT_MS = 500
const TOUCHPAD_DELTA_THRESHOLD = 7

type WheelInput = 'touchpad' | 'mouse-wheel'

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
  private mouseMode: 'idle' | 'primary' | 'pan' = 'idle'
  private activeTouch: number | null = null
  private previousPoint: Point = { x: 0, y: 0 }
  private wheelInput: WheelInput | null = null
  private lastWheelEventAt = Number.NEGATIVE_INFINITY

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: InputCallbacks,
  ) {
    canvas.tabIndex = 0
    canvas.addEventListener('mousedown', this.handleMouseDown)
    canvas.addEventListener('mousemove', this.handleMouseHover)
    canvas.addEventListener('touchstart', this.handleTouchStart)
    canvas.addEventListener('touchmove', this.handleTouchMove)
    canvas.addEventListener('touchend', this.handleTouchEnd)
    canvas.addEventListener('touchcancel', this.handleTouchCancel)
    canvas.addEventListener('wheel', this.handleWheel, { passive: false })
    canvas.addEventListener('dblclick', this.handleDoubleClick)
    canvas.addEventListener('contextmenu', this.preventContextMenu)
    canvas.addEventListener('keydown', this.handleKeyDown)
  }

  private getPoint(event: MouseEvent | WheelEvent | Touch): Point {
    const bounds = this.canvas.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }

  private handleMouseDown = (event: MouseEvent) => {
    if (this.mouseMode !== 'idle') return
    this.canvas.focus({ preventScroll: true })
    this.previousPoint = this.getPoint(event)
    this.callbacks.pointerPosition(this.previousPoint)

    window.addEventListener('mousemove', this.handleMouseMove)
    window.addEventListener('mouseup', this.handleMouseUp)

    if (event.button === 2) {
      this.mouseMode = 'pan'
      this.canvas.style.cursor = 'grabbing'
      return
    }

    if (event.button === 0) {
      this.mouseMode = 'primary'
      this.callbacks.primaryStart(this.previousPoint, {
        additive: event.ctrlKey || event.metaKey,
        duplicate: event.shiftKey,
        subtractive: event.altKey,
      })
    }
  }

  private handleMouseMove = (event: MouseEvent) => {
    const point = this.getPoint(event)
    this.callbacks.pointerPosition(point)
    if (this.mouseMode === 'pan') {
      this.callbacks.pan({
        x: point.x - this.previousPoint.x,
        y: point.y - this.previousPoint.y,
      })
    } else if (this.mouseMode === 'primary') {
      this.callbacks.primaryMove(point, {
        additive: event.ctrlKey || event.metaKey,
        duplicate: event.shiftKey,
        subtractive: event.altKey,
      })
    }
    this.previousPoint = point
  }

  private handleMouseHover = (event: MouseEvent) => {
    if (this.mouseMode === 'idle') this.callbacks.pointerPosition(this.getPoint(event))
  }

  private handleMouseUp = (event: MouseEvent) => {
    const point = this.getPoint(event)
    if (this.mouseMode === 'primary') {
      this.callbacks.primaryEnd(point, {
        additive: event.ctrlKey || event.metaKey,
        duplicate: event.shiftKey,
        subtractive: event.altKey,
      })
    }
    this.mouseMode = 'idle'
    this.canvas.style.cursor = 'default'
    window.removeEventListener('mousemove', this.handleMouseMove)
    window.removeEventListener('mouseup', this.handleMouseUp)
  }

  private handleTouchStart = (event: TouchEvent) => {
    if (this.activeTouch !== null || event.changedTouches.length === 0) return
    event.preventDefault()
    const touch = event.changedTouches[0]
    this.activeTouch = touch.identifier
    this.previousPoint = this.getPoint(touch)
    this.callbacks.pointerPosition(this.previousPoint)
    this.callbacks.primaryStart(this.previousPoint, {
      additive: false,
      duplicate: false,
      subtractive: false,
    })
  }

  private handleTouchMove = (event: TouchEvent) => {
    const touch = this.getActiveTouch(event.touches)
    if (!touch) return
    event.preventDefault()
    const point = this.getPoint(touch)
    this.callbacks.pointerPosition(point)
    this.callbacks.primaryMove(point, {
      additive: false,
      duplicate: false,
      subtractive: false,
    })
    this.previousPoint = point
  }

  private handleTouchEnd = (event: TouchEvent) => {
    const touch = this.getActiveTouch(event.changedTouches)
    if (!touch) return
    event.preventDefault()
    const point = this.getPoint(touch)
    this.callbacks.pointerPosition(point)
    this.callbacks.primaryEnd(point, {
      additive: false,
      duplicate: false,
      subtractive: false,
    })
    this.activeTouch = null
  }

  private handleTouchCancel = (event: TouchEvent) => {
    const touch = this.getActiveTouch(event.changedTouches)
    if (!touch) return
    event.preventDefault()
    const point = this.getPoint(touch)
    this.callbacks.pointerPosition(point)
    this.callbacks.primaryEnd(point, {
      additive: false,
      duplicate: false,
      subtractive: false,
    })
    this.activeTouch = null
  }

  private getActiveTouch(touches: TouchList): Touch | null {
    if (this.activeTouch === null) return null
    for (let index = 0; index < touches.length; index += 1) {
      const touch = touches[index]
      if (touch.identifier === this.activeTouch) return touch
    }
    return null
  }

  private handleWheel = (event: WheelEvent) => {
    event.preventDefault()

    const startsNewSession = event.timeStamp - this.lastWheelEventAt >= WHEEL_SESSION_TIMEOUT_MS
    if (startsNewSession || this.wheelInput === null) {
      const initialDelta = Math.max(Math.abs(event.deltaX), Math.abs(event.deltaY))
      this.wheelInput = initialDelta < TOUCHPAD_DELTA_THRESHOLD ? 'touchpad' : 'mouse-wheel'
    }
    this.lastWheelEventAt = event.timeStamp

    if (event.ctrlKey) {
      this.callbacks.zoom(this.getPoint(event), event.deltaY * 4)
      return
    }

    if (this.wheelInput === 'mouse-wheel') {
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
    this.canvas.removeEventListener('mousedown', this.handleMouseDown)
    this.canvas.removeEventListener('mousemove', this.handleMouseHover)
    window.removeEventListener('mousemove', this.handleMouseMove)
    window.removeEventListener('mouseup', this.handleMouseUp)
    this.canvas.removeEventListener('touchstart', this.handleTouchStart)
    this.canvas.removeEventListener('touchmove', this.handleTouchMove)
    this.canvas.removeEventListener('touchend', this.handleTouchEnd)
    this.canvas.removeEventListener('touchcancel', this.handleTouchCancel)
    this.canvas.removeEventListener('wheel', this.handleWheel)
    this.canvas.removeEventListener('dblclick', this.handleDoubleClick)
    this.canvas.removeEventListener('contextmenu', this.preventContextMenu)
    this.canvas.removeEventListener('keydown', this.handleKeyDown)
  }
}
