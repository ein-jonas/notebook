import { Container, Graphics } from 'pixi.js'

import { POST_IT_SIZE } from '@/constants/boardLayout'
import type { PostIt } from '@/types/board'

import { GridLayer } from './GridLayer'
import { HelperLines } from './HelperLines'
import { PostItView } from './PostItView'
import { SelectionLayer } from './SelectionLayer'
import type { Point, SnapLine, Viewport } from './types'

export class BoardStage {
  readonly root = new Container()
  readonly world = new Container()
  readonly grid = new GridLayer()
  readonly helperLines = new HelperLines()
  readonly selection = new SelectionLayer()
  private readonly hierarchy = new Graphics()
  private readonly noteLayer = new Container()
  private readonly duplicatePreviewLayer = new Container()
  private readonly noteViews = new Map<string, PostItView>()
  private readonly parentIds = new Map<string, string | null>()
  private readonly noteOrders = new Map<string, number>()
  private readonly duplicatePreviews = new Map<string, PostItView>()
  private viewport: Viewport = { x: 0, y: 0, scale: 1 }

  constructor() {
    this.world.addChild(
      this.grid,
      this.hierarchy,
      this.noteLayer,
      this.duplicatePreviewLayer,
      this.helperLines,
      this.selection,
    )
    this.root.addChild(this.world)
  }

  setNotes(notes: PostIt[], selectedIds: string[]) {
    const incomingIds = new Set(notes.map((note) => note.id))
    this.parentIds.clear()
    this.noteOrders.clear()
    notes.forEach((note) => {
      this.parentIds.set(note.id, note.parentId)
      this.noteOrders.set(note.id, note.order)
    })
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
    this.drawHierarchy()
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
    this.drawHierarchy()
  }

  private drawHierarchy() {
    this.hierarchy.clear()
    const childrenByParent = new Map<string, string[]>()
    this.parentIds.forEach((parentId, noteId) => {
      if (!parentId) return
      const children = childrenByParent.get(parentId) ?? []
      children.push(noteId)
      childrenByParent.set(parentId, children)
    })

    childrenByParent.forEach((childIds, parentId) => {
      const parent = this.noteViews.get(parentId)
      const sortedChildIds = childIds.sort(
        (first, second) => (this.noteOrders.get(first) ?? 0) - (this.noteOrders.get(second) ?? 0),
      )
      const firstChild = this.noteViews.get(sortedChildIds[0])
      if (!parent || !firstChild) return
      const parentCenter = {
        x: parent.x + POST_IT_SIZE / 2,
        y: parent.y + POST_IT_SIZE / 2,
      }
      const childCenter = {
        x: firstChild.x + POST_IT_SIZE / 2,
        y: firstChild.y + POST_IT_SIZE / 2,
      }
      const distance = Math.hypot(childCenter.x - parentCenter.x, childCenter.y - parentCenter.y)
      if (distance === 0) return
      const direction = {
        x: (childCenter.x - parentCenter.x) / distance,
        y: (childCenter.y - parentCenter.y) / distance,
      }
      const perpendicular = { x: -direction.y, y: direction.x }
      const center = {
        x: (parentCenter.x + childCenter.x) / 2,
        y: (parentCenter.y + childCenter.y) / 2,
      }
      const tip = { x: center.x + direction.x * 7, y: center.y + direction.y * 7 }
      const back = { x: center.x - direction.x * 6, y: center.y - direction.y * 6 }

      this.hierarchy
        .moveTo(tip.x, tip.y)
        .lineTo(back.x + perpendicular.x * 6, back.y + perpendicular.y * 6)
        .lineTo(back.x - perpendicular.x * 6, back.y - perpendicular.y * 6)
        .closePath()
        .fill({ color: 0x5278ff, alpha: 0.82 })

      sortedChildIds.slice(1).forEach((childId, index) => {
        const previous = this.noteViews.get(sortedChildIds[index])
        const child = this.noteViews.get(childId)
        if (!previous || !child) return
        const separator = {
          x: (previous.x + POST_IT_SIZE + child.x) / 2,
          y: (previous.y + child.y) / 2 + POST_IT_SIZE / 2,
        }
        this.hierarchy
          .moveTo(separator.x, separator.y - 8)
          .lineTo(separator.x, separator.y + 8)
          .stroke({ color: 0x5278ff, alpha: 0.82, width: 3 })
      })
    })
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
  }
}
