import type { Point } from './types'

interface EditorOptions {
  change(noteId: string, title: string): void
  commit(noteId: string, title: string): void
  close(): void
}

export class TextEditorOverlay {
  private readonly textarea = document.createElement('textarea')
  private noteId: string | null = null
  private worldPosition: Point = { x: 0, y: 0 }

  constructor(
    private readonly host: HTMLElement,
    private readonly options: EditorOptions,
  ) {
    this.textarea.className = 'pixi-title-editor'
    Object.assign(this.textarea.style, {
      position: 'absolute',
      zIndex: '12',
      display: 'none',
      resize: 'none',
      boxSizing: 'border-box',
      border: '2px dashed rgba(44, 43, 39, 0.38)',
      outline: 'none',
      color: '#2c2b27',
      background: 'transparent',
      fontFamily: 'Manrope, system-ui, sans-serif',
      fontWeight: '700',
      lineHeight: '1.18',
      overflow: 'hidden',
    })
    this.textarea.maxLength = 120
    this.textarea.setAttribute('aria-label', 'Post-it-Titel bearbeiten')
    this.textarea.addEventListener('input', this.handleInput)
    this.textarea.addEventListener('blur', this.commit)
    this.textarea.addEventListener('keydown', this.handleKeyDown)
    host.appendChild(this.textarea)
  }

  open(
    noteId: string,
    value: string,
    worldPosition: Point,
    screenPosition: Point,
    scale: number,
    selectAll: boolean,
  ) {
    this.noteId = noteId
    this.worldPosition = worldPosition
    this.textarea.value = value
    this.textarea.style.display = 'block'
    this.reposition(screenPosition, scale)
    this.textarea.focus({ preventScroll: true })
    if (selectAll) {
      this.textarea.select()
    } else {
      const end = value.length
      this.textarea.setSelectionRange(end, end)
    }
  }

  reposition(screenPosition: Point, scale: number) {
    if (!this.noteId) return
    Object.assign(this.textarea.style, {
      left: `${screenPosition.x + 22 * scale}px`,
      top: `${screenPosition.y + 28 * scale}px`,
      width: `${166 * scale}px`,
      height: `${140 * scale}px`,
      fontSize: `${24 * scale}px`,
      padding: '0',
    })
  }

  get position() {
    return this.worldPosition
  }

  get activeId() {
    return this.noteId
  }

  close(commit = true) {
    if (!this.noteId) return
    if (commit) {
      this.commit()
      return
    }
    this.noteId = null
    this.textarea.style.display = 'none'
  }

  private commit = () => {
    if (!this.noteId) return
    const noteId = this.noteId
    const title = this.textarea.value.trim() || 'Unbenannte Idee'
    this.noteId = null
    this.textarea.style.display = 'none'
    this.options.commit(noteId, title)
    this.options.close()
  }

  private handleInput = () => {
    if (!this.noteId || document.activeElement !== this.textarea) return
    this.options.change(this.noteId, this.textarea.value)
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      this.close(false)
      this.options.close()
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      this.commit()
    }
  }

  destroy() {
    this.textarea.removeEventListener('input', this.handleInput)
    this.textarea.removeEventListener('blur', this.commit)
    this.textarea.removeEventListener('keydown', this.handleKeyDown)
    this.textarea.remove()
  }
}
