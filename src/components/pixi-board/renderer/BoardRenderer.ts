import { Application } from 'pixi.js'

import { GRID_SIZE, POST_IT_SIZE } from '@/constants/boardLayout'
import type { PostIt } from '@/types/board'

import { BoardStage } from './BoardStage'
import { InputController } from './InputController'
import { RenderLoop } from './RenderLoop'
import { SnapEngine } from './SnapEngine'
import { TextEditorOverlay } from './TextEditorOverlay'
import type { NoteMove, Point, RendererEvents, RendererState } from './types'

const HIERARCHY_DROP_DISTANCE = 64
const HIERARCHY_MIN_OVERLAP = POST_IT_SIZE * 0.35

interface DragState {
  anchorId: string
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

export class BoardRenderer {
  private readonly app = new Application()
  private readonly stage = new BoardStage()
  private readonly snapEngine = new SnapEngine()
  private readonly loop = RenderLoop.getInstance()
  private input: InputController | null = null
  private editor: TextEditorOverlay | null = null
  private notes: PostIt[] = []
  private selectedIds: string[] = []
  private drag: DragState | null = null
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
    this.selectedIds = [...state.selectedIds]
    this.stage.setNotes(state.notes, state.selectedIds)
    this.stage.setEditing(state.editingId)
    this.stage.grid.setVisible(state.gridVisible)
    this.setEditingId(state.editingId, state.selectTitleOnEdit)
    if (!this.initialViewFitted && state.notes.length > 0) {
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
    if (this.notes.length === 0) {
      this.stage.setViewport({ x: 0, y: 0, scale: 1 })
      return
    }

    const padding = 64
    const left = Math.min(...this.notes.map((note) => note.position.x))
    const top = Math.min(...this.notes.map((note) => note.position.y))
    const right = Math.max(...this.notes.map((note) => note.position.x + POST_IT_SIZE))
    const bottom = Math.max(...this.notes.map((note) => note.position.y + POST_IT_SIZE))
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

  private get center(): Point {
    return { x: this.host.clientWidth / 2, y: this.host.clientHeight / 2 }
  }

  private handlePrimaryStart(
    screenPoint: Point,
    modifiers: { additive: boolean; duplicate: boolean; subtractive: boolean },
  ) {
    const point = this.stage.screenToWorld(screenPoint)
    const hit = this.stage.findNoteAt(point)
    if (hit) {
      const ids = this.selectedIds.includes(hit.noteId)
        ? this.selectedIds
        : modifiers.additive
          ? [...this.selectedIds, hit.noteId]
          : [hit.noteId]
      this.setSelection(ids)
      const dragIds = this.withDescendants(ids)
      const selected = new Set(dragIds)
      this.drag = {
        anchorId: hit.noteId,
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

    if (this.editor?.activeId) this.events.editChange(null)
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
    if (this.drag) {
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
    if (this.drag) {
      this.handlePrimaryMove(screenPoint, modifiers)
      if (this.drag.moved && this.drag.preview.length > 0) {
        if (this.drag.duplicate) {
          this.events.notesDuplicate(
            this.drag.preview.map(({ id, position }) => ({ sourceId: id, position })),
          )
        } else {
          const moves = this.getHierarchyDrop(this.drag.preview, this.drag.anchorId)
          this.stage.moveNotes(moves)
          this.events.notesMove(moves)
        }
      }
      this.drag = null
      this.stage.hideDuplicatePreview()
      this.stage.hideHelperLines()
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
    const hit = this.stage.findNoteAt(point)
    if (hit) {
      const note = this.notes.find((item) => item.id === hit.noteId)
      if (note) this.openEditor(note, false)
    } else {
      this.events.noteAdd({ x: point.x - 105, y: point.y - 105 })
    }
  }

  private getHierarchyDrop(moves: NoteMove[], anchorId: string): NoteMove[] {
    const anchorMove = moves.find((move) => move.id === anchorId)
    const source = this.notes.find((note) => note.id === anchorId)
    if (!anchorMove || !source) return moves

    const movingIds = new Set(moves.map((move) => move.id))
    const translateMoves = (
      position: Point,
      relationship: { parentId: string | null; order: number },
    ) => {
      const delta = {
        x: position.x - anchorMove.position.x,
        y: position.y - anchorMove.position.y,
      }
      return moves.map((move) => ({
        ...move,
        ...(move.id === anchorId ? relationship : {}),
        position: {
          x: move.position.x + delta.x,
          y: move.position.y + delta.y,
        },
      }))
    }
    const parentById = new Map(this.notes.map((note) => [note.id, note.parentId]))
    const isDescendant = (candidateId: string) => {
      let parentId = parentById.get(candidateId)
      const visited = new Set<string>()
      while (parentId && !visited.has(parentId)) {
        if (parentId === source.id) return true
        visited.add(parentId)
        parentId = parentById.get(parentId)
      }
      return false
    }
    const targets = this.notes.filter((note) => !movingIds.has(note.id) && !isDescendant(note.id))
    const horizontalOverlap = (target: PostIt) =>
      Math.min(anchorMove.position.x + POST_IT_SIZE, target.position.x + POST_IT_SIZE) -
      Math.max(anchorMove.position.x, target.position.x)
    const verticalOverlap = (target: PostIt) =>
      Math.min(anchorMove.position.y + POST_IT_SIZE, target.position.y + POST_IT_SIZE) -
      Math.max(anchorMove.position.y, target.position.y)

    const childTarget = targets
      .filter(
        (target) =>
          anchorMove.position.y >= target.position.y &&
          Math.abs(anchorMove.position.y - (target.position.y + POST_IT_SIZE)) <=
            HIERARCHY_DROP_DISTANCE &&
          horizontalOverlap(target) >= HIERARCHY_MIN_OVERLAP,
      )
      .sort(
        (first, second) =>
          Math.abs(anchorMove.position.y - (first.position.y + POST_IT_SIZE)) -
          Math.abs(anchorMove.position.y - (second.position.y + POST_IT_SIZE)),
      )[0]
    const siblingTarget = targets
      .filter(
        (target) =>
          anchorMove.position.x >= target.position.x &&
          Math.abs(anchorMove.position.x - (target.position.x + POST_IT_SIZE)) <=
            HIERARCHY_DROP_DISTANCE &&
          verticalOverlap(target) >= HIERARCHY_MIN_OVERLAP,
      )
      .sort(
        (first, second) =>
          Math.abs(anchorMove.position.x - (first.position.x + POST_IT_SIZE)) -
          Math.abs(anchorMove.position.x - (second.position.x + POST_IT_SIZE)),
      )[0]

    if (childTarget) {
      const childOrders = this.notes
        .filter((note) => note.parentId === childTarget.id && !movingIds.has(note.id))
        .map((note) => note.order)
      return translateMoves(
        {
          x: childTarget.position.x,
          y: childTarget.position.y + GRID_SIZE,
        },
        {
          parentId: childTarget.id,
          order: childOrders.length > 0 ? Math.max(...childOrders) + 1 : 0,
        },
      )
    }

    if (siblingTarget) {
      return translateMoves(
        {
          x: siblingTarget.position.x + GRID_SIZE,
          y: siblingTarget.position.y,
        },
        {
          parentId: siblingTarget.parentId,
          order: siblingTarget.order + 0.5,
        },
      )
    }

    if (!source.parentId) return moves
    const rootOrders = this.notes
      .filter((note) => note.parentId === null && !movingIds.has(note.id))
      .map((note) => note.order)
    return moves.map((move) => ({
      ...move,
      ...(move.id === anchorId
        ? {
            parentId: null,
            order: rootOrders.length > 0 ? Math.max(...rootOrders) + 1 : 0,
          }
        : {}),
    }))
  }

  private withDescendants(noteIds: string[]) {
    const expanded = new Set(noteIds)
    let changed = true
    while (changed) {
      changed = false
      this.notes.forEach((note) => {
        if (note.parentId && expanded.has(note.parentId) && !expanded.has(note.id)) {
          expanded.add(note.id)
          changed = true
        }
      })
    }
    return this.notes.filter((note) => expanded.has(note.id)).map((note) => note.id)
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
