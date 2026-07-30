import { GRID_SIZE, POST_IT_SIZE } from '@/constants/boardLayout'

import type { Point, SnapLine, SnapResult } from './types'

interface SnapNote {
  id: string
  position: Point
}

const SNAP_DISTANCE = 14
const SNAP_NEIGHBOR_GAP = 64

function axisGap(sourceStart: number, targetStart: number) {
  return Math.max(
    0,
    sourceStart - (targetStart + POST_IT_SIZE),
    targetStart - (sourceStart + POST_IT_SIZE),
  )
}

function anchors(position: Point) {
  return {
    x: [position.x, position.x + POST_IT_SIZE / 2, position.x + POST_IT_SIZE],
    y: [position.y, position.y + POST_IT_SIZE / 2, position.y + POST_IT_SIZE],
  }
}

export class SnapEngine {
  calculate(moving: SnapNote[], stationary: SnapNote[]): SnapResult {
    let bestX = SNAP_DISTANCE + 1
    let bestY = SNAP_DISTANCE + 1
    let deltaX = 0
    let deltaY = 0
    let xLine: SnapLine | null = null
    let yLine: SnapLine | null = null

    if (moving.length > 0) {
      const left = Math.min(...moving.map((note) => note.position.x))
      const top = Math.min(...moving.map((note) => note.position.y))
      const right = Math.max(...moving.map((note) => note.position.x + POST_IT_SIZE))
      const bottom = Math.max(...moving.map((note) => note.position.y + POST_IT_SIZE))
      const gridX = Math.round(left / GRID_SIZE) * GRID_SIZE
      const gridY = Math.round(top / GRID_SIZE) * GRID_SIZE

      if (Math.abs(gridX - left) <= SNAP_DISTANCE) {
        bestX = Math.abs(gridX - left)
        deltaX = gridX - left
        xLine = { axis: 'x', value: gridX, from: top - 24, to: bottom + 24 }
      }
      if (Math.abs(gridY - top) <= SNAP_DISTANCE) {
        bestY = Math.abs(gridY - top)
        deltaY = gridY - top
        yLine = { axis: 'y', value: gridY, from: left - 24, to: right + 24 }
      }
    }

    moving.forEach((source) => {
      stationary.forEach((target) => {
        const sourceAnchors = anchors(source.position)
        const targetAnchors = anchors(target.position)
        if (axisGap(source.position.y, target.position.y) <= SNAP_NEIGHBOR_GAP) {
          sourceAnchors.x.forEach((sourceX) => {
            targetAnchors.x.forEach((targetX) => {
              const distance = targetX - sourceX
              if (Math.abs(distance) <= SNAP_DISTANCE && Math.abs(distance) < bestX) {
                bestX = Math.abs(distance)
                deltaX = distance
                xLine = {
                  axis: 'x',
                  value: targetX,
                  from: Math.min(source.position.y, target.position.y) - 24,
                  to: Math.max(source.position.y, target.position.y) + POST_IT_SIZE + 24,
                }
              }
            })
          })
        }
        if (axisGap(source.position.x, target.position.x) <= SNAP_NEIGHBOR_GAP) {
          sourceAnchors.y.forEach((sourceY) => {
            targetAnchors.y.forEach((targetY) => {
              const distance = targetY - sourceY
              if (Math.abs(distance) <= SNAP_DISTANCE && Math.abs(distance) < bestY) {
                bestY = Math.abs(distance)
                deltaY = distance
                yLine = {
                  axis: 'y',
                  value: targetY,
                  from: Math.min(source.position.x, target.position.x) - 24,
                  to: Math.max(source.position.x, target.position.x) + POST_IT_SIZE + 24,
                }
              }
            })
          })
        }
      })
    })

    return {
      delta: { x: deltaX, y: deltaY },
      lines: [xLine, yLine].filter((line): line is SnapLine => line !== null),
    }
  }
}
