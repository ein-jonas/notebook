import { Application } from 'pixi.js'

import { POST_IT_SIZE } from '@/constants/boardLayout'
import type { BoardImage, PostIt } from '@/types/board'

import { BoardStage } from './BoardStage'
import { InputController } from './InputController'
import { RenderLoop } from './RenderLoop'
import { SnapEngine } from './SnapEngine'
import { TextEditorOverlay } from './TextEditorOverlay'
import type { Point, RendererEvents, RendererState, StackRenderData } from './types'

interface DragState {
  start: Point
  origins: Map<string, Point>
  preview: Array<{ id: string; position: Point }>
  moved: boolean
  duplicate: boolean
}

interface SelectionState {
  start: Point
  end: Point
  baseIds: string[]
  mode: 'replace' | 'add' | 'subtract'
}

interface StackDragState {
  id: string
  start: Point
  origin: Point
  preview: Point
  moved: boolean
}

interface ImageDragState {
  id: string
  mode: 'move' | 'resize'
  start: Point
  origin: Point
  originalWidth: number
  originalHeight: number
  previewPosition: Point
  previewSize: { width: number; height: number }
  moved: boolean
}

export class BoardRenderer {
  private readonly app = new Application()
  private readonly stage = new BoardStage()
  private readonly snapEngine = new SnapEngine()
  private readonly loop = RenderLoop.getInstance()
  private input: InputController | null = null
  private editor: TextEditorOverlay | null = null
  private notes: PostIt[] = []
  private images: BoardImage[] = []
  private stacks: StackRenderData[] = []
  private selectedIds: string[] = []
  private drag: DragState | null = null
  private stackDrag: StackDragState | null = null
  private imageDrag: ImageDragState | null = null
  private selection: SelectionState | null = null
  private initialViewFitted = false
  private pointerPosition: Point = { x: 220, y: 180 }
  private readonly renderFrame = () => {
    this.syncEditorPosition()
    this.app.render()
  }

  constructor(
    private readonly host: HTMLElement,
    private readonly events: RendererEvents,
  ) {}

  async init() {
    await this.app.init({
      resizeTo: this.host,
      preference: 'webgl',
      antialias: true,
      autoStart: false,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio, 2),
      background: '#f3f0e7',
    })
    this.app.stage.addChild(this.stage.root)
    this.host.appendChild(this.app.canvas)
    this.editor = new TextEditorOverlay(this.host, {
      change: (noteId, title) => this.events.titleChange(noteId, title),
      commit: (noteId, title) => this.events.titleChange(noteId, title),
      close: () => {
        this.stage.setEditing(null)
        this.events.editChange(null)
      },
    })
    this.input = new InputController(this.app.canvas, {
      pointerPosition: (point) => {
        this.pointerPosition = this.stage.screenToWorld(point)
      },
      primaryStart: (point, modifiers) => this.handlePrimaryStart(point, modifiers),
      primaryMove: (point, modifiers) => this.handlePrimaryMove(point, modifiers),
      primaryEnd: (point, modifiers) => this.handlePrimaryEnd(point, modifiers),
      pan: (delta) => this.panBy(delta),
      zoom: (point, delta) => this.zoomAt(point, delta),
      doubleClick: (point) => this.handleDoubleClick(point),
      textInput: (value) => this.handleTextInput(value),
    })
    this.loop.add(this.renderFrame)
  }

  setState(state: RendererState) {
    this.notes = state.notes
    this.images = state.images
    this.stacks = state.stacks
    this.selectedIds = [...state.selectedIds]
    this.stage.setNotes(state.notes, state.selectedIds)
    this.stage.setImages(state.images, state.selectedImageId)
    this.stage.setStacks(state.stacks)
    this.stage.setEditing(state.editingId)
    this.stage.grid.setVisible(state.gridVisible)
    this.setEditingId(state.editingId, state.selectTitleOnEdit)
    if (
      !this.initialViewFitted &&
      (state.notes.length > 0 || state.images.length > 0 || state.stacks.length > 0)
    ) {
      this.initialViewFitted = true
      this.resetView()
    }
  }

  setGridVisible(visible: boolean) {
    this.stage.grid.setVisible(visible)
  }

  zoomIn() {
    this.zoomAt(this.center, -240)
  }

  zoomOut() {
    this.zoomAt(this.center, 240)
  }

  resetView() {
    const items = [
      ...this.notes.map((note) => ({
        ...note.position,
        width: POST_IT_SIZE,
        height: POST_IT_SIZE,
      })),
      ...this.stacks.map((stack) => ({
        ...stack.position,
        width: POST_IT_SIZE,
        height: POST_IT_SIZE,
      })),
      ...this.images.map((image) => ({
        ...image.position,
        width: image.width,
        height: image.height,
      })),
    ]
    if (items.length === 0) {
      this.stage.setViewport({ x: 0, y: 0, scale: 1 })
      return
    }

    const padding = 64
    const left = Math.min(...items.map((position) => position.x))
    const top = Math.min(...items.map((position) => position.y))
    const right = Math.max(...items.map((item) => item.x + item.width))
    const bottom = Math.max(...items.map((item) => item.y + item.height))
    const contentWidth = right - left
    const contentHeight = bottom - top
    const availableWidth = Math.max(1, this.host.clientWidth - padding * 2)
    const availableHeight = Math.max(1, this.host.clientHeight - padding * 2)
    const scale = Math.min(1, availableWidth / contentWidth, availableHeight / contentHeight)

    this.stage.setViewport({
      scale,
      x: (this.host.clientWidth - contentWidth * scale) / 2 - left * scale,
      y: (this.host.clientHeight - contentHeight * scale) / 2 - top * scale,
    })
  }

  getPointerPosition(): Point {
    return { ...this.pointerPosition }
  }

  getWorldPosition(screenPoint: Point): Point {
    return this.stage.screenToWorld(screenPoint)
  }

  private get center(): Point {
    return { x: this.host.clientWidth / 2, y: this.host.clientHeight / 2 }
  }

  private handlePrimaryStart(
    screenPoint: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ) {
    const point = this.stage.screenToWorld(screenPoint)
    const resizeHit = this.stage.findImageResizeHandleAt(point)
    const imageHit = resizeHit ?? this.stage.findImageAt(point)
    if (imageHit) {
      const image = this.images.find((item) => item.id === imageHit.imageId)
      if (!image) return
      this.setSelection([])
      this.events.imageSelect(image.id)
      this.imageDrag = {
        id: image.id,
        mode: resizeHit ? 'resize' : 'move',
        start: point,
        origin: { ...image.position },
        originalWidth: image.width,
        originalHeight: image.height,
        previewPosition: { ...image.position },
        previewSize: { width: image.width, height: image.height },
        moved: false,
      }
      return
    }
    const hit = this.stage.findNoteAt(point)
    if (hit) {
      const ids = this.selectedIds.includes(hit.noteId)
        ? this.selectedIds
        : modifiers.additive
          ? [...this.selectedIds, hit.noteId]
          : [hit.noteId]
      this.setSelection(ids)
      const selected = new Set(ids)
      this.drag = {
        start: point,
        origins: new Map(
          this.notes
            .filter((note) => selected.has(note.id))
            .map((note) => [note.id, { ...note.position }]),
        ),
        preview: [],
        moved: false,
        duplicate: modifiers.duplicate,
      }
      return
    }
    const stackHit = this.stage.findStackAt(point)
    if (stackHit) {
      this.setSelection([])
      this.stackDrag = {
        id: stackHit.stackId,
        start: point,
        origin: { x: stackHit.x, y: stackHit.y },
        preview: { x: stackHit.x, y: stackHit.y },
        moved: false,
      }
      return
    }

    if (this.editor?.activeId) this.events.editChange(null)
    this.events.imageSelect(null)
    const baseIds = [...this.selectedIds]
    const mode = modifiers.subtractive
      ? 'subtract'
      : modifiers.additive || modifiers.duplicate
        ? 'add'
        : 'replace'
    if (mode === 'replace') this.setSelection([])
    this.selection = { start: point, end: point, baseIds, mode }
    this.stage.selection.drawSelection(point, point)
  }

  private handlePrimaryMove(
    screenPoint: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ) {
    const point = this.stage.screenToWorld(screenPoint)
    if (this.imageDrag) {
      const delta = {
        x: point.x - this.imageDrag.start.x,
        y: point.y - this.imageDrag.start.y,
      }
      if (Math.abs(delta.x) + Math.abs(delta.y) > 2) this.imageDrag.moved = true
      if (this.imageDrag.mode === 'move') {
        this.imageDrag.previewPosition = {
          x: this.imageDrag.origin.x + delta.x,
          y: this.imageDrag.origin.y + delta.y,
        }
        this.stage.moveImage(this.imageDrag.id, this.imageDrag.previewPosition)
      } else {
        const aspectRatio = this.imageDrag.originalWidth / this.imageDrag.originalHeight
        const width = Math.max(80, this.imageDrag.originalWidth + delta.x)
        const height = width / aspectRatio
        this.imageDrag.previewSize = { width, height }
        this.stage.resizeImage(this.imageDrag.id, width, height)
      }
    } else if (this.drag) {
      if (this.drag.duplicate !== modifiers.duplicate) {
        this.drag.duplicate = modifiers.duplicate
        if (this.drag.duplicate) {
          this.stage.moveNotes([...this.drag.origins].map(([id, position]) => ({ id, position })))
        } else {
          this.stage.hideDuplicatePreview()
          if (this.drag.moved) this.stage.bringNotesToFront([...this.drag.origins.keys()])
        }
      }
      const delta = { x: point.x - this.drag.start.x, y: point.y - this.drag.start.y }
      if (!this.drag.moved && Math.abs(delta.x) + Math.abs(delta.y) > 2) {
        this.drag.moved = true
        this.setSelection([...this.drag.origins.keys()])
        if (!this.drag.duplicate) this.stage.bringNotesToFront([...this.drag.origins.keys()])
      }
      const proposed = [...this.drag.origins].map(([id, origin]) => ({
        id,
        position: { x: origin.x + delta.x, y: origin.y + delta.y },
      }))
      const movingIds = new Set(proposed.map(({ id }) => id))
      const stationary = this.drag.duplicate
        ? this.notes
        : this.notes.filter((note) => !movingIds.has(note.id))
      const snap = this.snapEngine.calculate(proposed, stationary)
      this.drag.preview = proposed.map(({ id, position }) => ({
        id,
        position: {
          x: position.x + snap.delta.x,
          y: position.y + snap.delta.y,
        },
      }))
      if (this.drag.duplicate) {
        this.stage.showDuplicatePreview(this.notes, this.drag.preview)
      } else {
        this.stage.moveNotes(this.drag.preview)
      }
      this.stage.showHelperLines(snap.lines)
    } else if (this.stackDrag) {
      const delta = {
        x: point.x - this.stackDrag.start.x,
        y: point.y - this.stackDrag.start.y,
      }
      if (Math.abs(delta.x) + Math.abs(delta.y) > 2) this.stackDrag.moved = true
      this.stackDrag.preview = {
        x: this.stackDrag.origin.x + delta.x,
        y: this.stackDrag.origin.y + delta.y,
      }
      this.stage.moveStack(this.stackDrag.id, this.stackDrag.preview)
    } else if (this.selection) {
      this.selection.mode = modifiers.subtractive
        ? 'subtract'
        : modifiers.additive || modifiers.duplicate
          ? 'add'
          : 'replace'
      this.selection.end = point
      this.stage.selection.drawSelection(this.selection.start, point)
      const hoveredIds = this.stage.selectInRect(this.selection.start, point)
      this.stage.setSelected(this.applySelectionMode(hoveredIds))
    }
  }

  private handlePrimaryEnd(
    screenPoint: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ) {
    if (this.imageDrag) {
      this.handlePrimaryMove(screenPoint, modifiers)
      if (this.imageDrag.moved) {
        if (this.imageDrag.mode === 'move') {
          this.events.imageMove(this.imageDrag.id, this.imageDrag.previewPosition)
        } else {
          this.events.imageResize(this.imageDrag.id, this.imageDrag.previewSize)
        }
      }
      this.imageDrag = null
      return
    }
    if (this.drag) {
      this.handlePrimaryMove(screenPoint, modifiers)
      if (this.drag.moved && this.drag.preview.length > 0) {
        if (this.drag.duplicate) {
          this.events.notesDuplicate(
            this.drag.preview.map(({ id, position }) => ({ sourceId: id, position })),
          )
        } else {
          const drop = this.getContainerDrop(this.drag.preview)
          if (drop?.type === 'stack') {
            this.events.stackAdd(drop.noteId, drop.stackId)
          } else if (drop?.type === 'create') {
            this.events.stackCreate([drop.noteId, drop.targetNoteId], drop.position)
          } else {
            this.events.notesMove(this.drag.preview)
          }
        }
      }
      this.drag = null
      this.stage.hideDuplicatePreview()
      this.stage.hideHelperLines()
      return
    }
    if (this.stackDrag) {
      if (this.stackDrag.moved) {
        this.events.stackMove(this.stackDrag.id, this.stackDrag.preview)
      } else {
        this.events.stackOpen(this.stackDrag.id)
      }
      this.stackDrag = null
      return
    }
    if (this.selection) {
      this.selection.mode = modifiers.subtractive
        ? 'subtract'
        : modifiers.additive || modifiers.duplicate
          ? 'add'
          : 'replace'
      this.selection.end = this.stage.screenToWorld(screenPoint)
      const ids = this.stage.selectInRect(this.selection.start, this.selection.end)
      this.setSelection(this.applySelectionMode(ids))
      this.stage.selection.hide()
      this.selection = null
    }
  }

  private applySelectionMode(ids: string[]) {
    if (!this.selection || this.selection.mode === 'replace') return ids
    if (this.selection.mode === 'add') {
      return [...new Set([...this.selection.baseIds, ...ids])]
    }
    const removed = new Set(ids)
    return this.selection.baseIds.filter((id) => !removed.has(id))
  }

  private handleDoubleClick(screenPoint: Point) {
    const point = this.stage.screenToWorld(screenPoint)
    if (this.stage.findImageAt(point)) return
    const stack = this.stage.findStackAt(point)
    if (stack) {
      this.events.stackOpen(stack.stackId)
      return
    }
    const hit = this.stage.findNoteAt(point)
    if (hit) {
      const note = this.notes.find((item) => item.id === hit.noteId)
      if (note) this.openEditor(note, false)
    } else {
      this.events.noteAdd({ x: point.x - 105, y: point.y - 105 })
    }
  }

  private getContainerDrop(moves: Array<{ id: string; position: Point }>) {
    if (moves.length !== 1) return null
    const move = moves[0]
    const overlapArea = (position: Point) => {
      const overlapX = Math.max(
        0,
        Math.min(move.position.x + POST_IT_SIZE, position.x + POST_IT_SIZE) -
          Math.max(move.position.x, position.x),
      )
      const overlapY = Math.max(
        0,
        Math.min(move.position.y + POST_IT_SIZE, position.y + POST_IT_SIZE) -
          Math.max(move.position.y, position.y),
      )
      return overlapX * overlapY
    }
    const threshold = POST_IT_SIZE * POST_IT_SIZE * 0.65
    const stack = this.stacks.find((item) => overlapArea(item.position) >= threshold)
    if (stack) return { type: 'stack' as const, noteId: move.id, stackId: stack.id }
    const target = this.notes.find(
      (note) => note.id !== move.id && overlapArea(note.position) >= threshold,
    )
    if (!target) return null
    return {
      type: 'create' as const,
      noteId: move.id,
      targetNoteId: target.id,
      position: { ...target.position },
    }
  }

  private handleTextInput(value: string) {
    if (this.selectedIds.length !== 1) return
    const note = this.notes.find((item) => item.id === this.selectedIds[0])
    if (note) this.openEditor(note, false, value)
  }

  private setSelection(ids: string[]) {
    this.selectedIds = [...new Set(ids)]
    this.stage.setSelected(this.selectedIds)
    this.events.selectionChange(this.selectedIds)
  }

  private panBy(delta: Point) {
    const viewport = this.stage.getViewport()
    this.stage.setViewport({ ...viewport, x: viewport.x + delta.x, y: viewport.y + delta.y })
  }

  private zoomAt(screenPoint: Point, delta: number) {
    const viewport = this.stage.getViewport()
    const before = this.stage.screenToWorld(screenPoint)
    const scale = Math.min(2.5, Math.max(0.25, viewport.scale * Math.exp(-delta * 0.001)))
    this.stage.setViewport({
      scale,
      x: screenPoint.x - before.x * scale,
      y: screenPoint.y - before.y * scale,
    })
  }

  private setEditingId(noteId: string | null, selectAll: boolean) {
    if (noteId === this.editor?.activeId) return
    this.stage.setEditing(noteId)
    if (!noteId) {
      this.editor?.close(true)
      return
    }
    const note = this.notes.find((item) => item.id === noteId)
    if (note) this.openEditor(note, selectAll)
  }

  private openEditor(note: PostIt, selectAll: boolean, value = note.title) {
    this.setSelection([note.id])
    this.stage.setEditing(note.id)
    const screenPosition = this.stage.worldToScreen(note.position)
    this.editor?.open(
      note.id,
      value,
      note.position,
      screenPosition,
      this.stage.getViewport().scale,
      selectAll,
    )
    this.events.editChange(note.id)
  }

  private syncEditorPosition() {
    if (!this.editor?.activeId) return
    this.editor.reposition(
      this.stage.worldToScreen(this.editor.position),
      this.stage.getViewport().scale,
    )
  }

  destroy() {
    this.loop.remove(this.renderFrame)
    this.input?.destroy()
    this.editor?.destroy()
    this.stage.destroy()
    this.app.destroy(true, { children: true })
  }
}
