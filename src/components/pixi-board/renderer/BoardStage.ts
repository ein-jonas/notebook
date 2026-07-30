import { Container } from 'pixi.js'

import { POST_IT_SIZE } from '@/constants/boardLayout'
import type { PostIt } from '@/types/board'

import { GridLayer } from './GridLayer'
import { HelperLines } from './HelperLines'
import { PostItView } from './PostItView'
import { SelectionLayer } from './SelectionLayer'
import { StackView } from './StackView'
import type { Point, SnapLine, StackRenderData, Viewport } from './types'

export class BoardStage {
  readonly root = new Container()
  readonly world = new Container()
  readonly grid = new GridLayer()
  readonly helperLines = new HelperLines()
  readonly selection = new SelectionLayer()
  private readonly noteLayer = new Container()
  private readonly stackLayer = new Container()
  private readonly duplicatePreviewLayer = new Container()
  private readonly noteViews = new Map<string, PostItView>()
  private readonly stackViews = new Map<string, StackView>()
  private readonly duplicatePreviews = new Map<string, PostItView>()
  private viewport: Viewport = { x: 0, y: 0, scale: 1 }

  constructor() {
    this.world.addChild(
      this.grid,
      this.stackLayer,
      this.noteLayer,
      this.duplicatePreviewLayer,
      this.helperLines,
      this.selection,
    )
    this.root.addChild(this.world)
  }

  setStacks(stacks: StackRenderData[]) {
    const incomingIds = new Set(stacks.map((stack) => stack.id))
    this.stackViews.forEach((view, id) => {
      if (!incomingIds.has(id)) {
        this.stackLayer.removeChild(view)
        view.destroy({ children: true })
        this.stackViews.delete(id)
      }
    })
    stacks.forEach((stack) => {
      let view = this.stackViews.get(stack.id)
      if (!view) {
        view = new StackView(stack)
        this.stackViews.set(stack.id, view)
        this.stackLayer.addChild(view)
      }
      view.update(stack)
    })
  }

  setNotes(notes: PostIt[], selectedIds: string[]) {
    const incomingIds = new Set(notes.map((note) => note.id))
    this.noteViews.forEach((view, id) => {
      if (!incomingIds.has(id)) {
        this.noteLayer.removeChild(view)
        view.destroy({ children: true })
        this.noteViews.delete(id)
      }
    })

    notes.forEach((note) => {
      let view = this.noteViews.get(note.id)
      if (!view) {
        view = new PostItView(note)
        this.noteViews.set(note.id, view)
        this.noteLayer.addChild(view)
      }
      view.update(note)
      view.setSelected(selectedIds.includes(note.id))
    })
  }

  setSelected(selectedIds: string[]) {
    const selected = new Set(selectedIds)
    this.noteViews.forEach((view, id) => view.setSelected(selected.has(id)))
  }

  setEditing(noteId: string | null) {
    this.noteViews.forEach((view, id) => view.setEditing(id === noteId))
  }

  setViewport(viewport: Viewport) {
    this.viewport = viewport
    this.world.position.set(viewport.x, viewport.y)
    this.world.scale.set(viewport.scale)
  }

  getViewport(): Viewport {
    return { ...this.viewport }
  }

  screenToWorld(point: Point): Point {
    return {
      x: (point.x - this.viewport.x) / this.viewport.scale,
      y: (point.y - this.viewport.y) / this.viewport.scale,
    }
  }

  worldToScreen(point: Point): Point {
    return {
      x: point.x * this.viewport.scale + this.viewport.x,
      y: point.y * this.viewport.scale + this.viewport.y,
    }
  }

  findNoteAt(point: Point) {
    const ordered = [...this.noteViews.values()].reverse()
    return ordered.find((view) => view.containsPoint(point.x, point.y)) ?? null
  }

  findStackAt(point: Point) {
    const ordered = [...this.stackViews.values()].reverse()
    return ordered.find((view) => view.containsPoint(point)) ?? null
  }

  selectInRect(start: Point, end: Point) {
    const left = Math.min(start.x, end.x)
    const right = Math.max(start.x, end.x)
    const top = Math.min(start.y, end.y)
    const bottom = Math.max(start.y, end.y)
    return [...this.noteViews.values()]
      .filter(
        (view) =>
          view.x < right &&
          view.x + POST_IT_SIZE > left &&
          view.y < bottom &&
          view.y + POST_IT_SIZE > top,
      )
      .map((view) => view.noteId)
  }

  moveNotes(positions: Array<{ id: string; position: Point }>) {
    positions.forEach(({ id, position }) => {
      this.noteViews.get(id)?.position.set(position.x, position.y)
    })
  }

  moveStack(stackId: string, position: Point) {
    this.stackViews.get(stackId)?.position.set(position.x, position.y)
  }

  bringNotesToFront(noteIds: string[]) {
    noteIds.forEach((id) => {
      const view = this.noteViews.get(id)
      if (!view) return
      this.noteLayer.setChildIndex(view, this.noteLayer.children.length - 1)
      this.noteViews.delete(id)
      this.noteViews.set(id, view)
    })
  }

  showDuplicatePreview(notes: PostIt[], positions: Array<{ id: string; position: Point }>) {
    const notesById = new Map(notes.map((note) => [note.id, note]))
    const visibleIds = new Set(positions.map(({ id }) => id))
    this.duplicatePreviews.forEach((view, id) => {
      if (!visibleIds.has(id)) {
        this.duplicatePreviewLayer.removeChild(view)
        view.destroy({ children: true })
        this.duplicatePreviews.delete(id)
      }
    })

    positions.forEach(({ id, position }) => {
      const source = notesById.get(id)
      if (!source) return
      let preview = this.duplicatePreviews.get(id)
      if (!preview) {
        preview = new PostItView(source)
        preview.alpha = 0.55
        this.duplicatePreviews.set(id, preview)
        this.duplicatePreviewLayer.addChild(preview)
      }
      preview.update({ ...source, position })
      preview.setSelected(false)
    })
  }

  hideDuplicatePreview() {
    this.duplicatePreviews.forEach((view) => view.destroy({ children: true }))
    this.duplicatePreviewLayer.removeChildren()
    this.duplicatePreviews.clear()
  }

  showHelperLines(lines: SnapLine[]) {
    this.helperLines.show(lines)
  }

  hideHelperLines() {
    this.helperLines.hide()
  }

  destroy() {
    this.hideDuplicatePreview()
    this.root.destroy({ children: true })
    this.noteViews.clear()
    this.stackViews.clear()
  }
}
