interface PositionedItem {
  position: { x: number; y: number }
}

interface ArrangeOptions {
  cardSize?: number
  gap?: number
  rowThreshold?: number
}

function centerY(item: PositionedItem, cardSize: number) {
  return item.position.y + cardSize / 2
}

export function sortBySpatialRows<Item extends PositionedItem>(
  items: Item[],
  cardSize = 210,
  rowThreshold = cardSize * 0.65,
) {
  const remaining = [...items]
  const result: Item[] = []

  while (remaining.length > 0) {
    const topCenter = Math.min(...remaining.map((item) => centerY(item, cardSize)))
    const upperBand = remaining.filter(
      (item) => centerY(item, cardSize) <= topCenter + rowThreshold,
    )
    const rowAnchor = upperBand.reduce((leftmost, item) =>
      item.position.x < leftmost.position.x ? item : leftmost,
    )
    const rowAxis = centerY(rowAnchor, cardSize)
    const row = remaining
      .filter((item) => Math.abs(centerY(item, cardSize) - rowAxis) <= rowThreshold)
      .sort((first, second) => first.position.x - second.position.x)

    result.push(...row)
    const rowItems = new Set(row)
    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      if (rowItems.has(remaining[index])) remaining.splice(index, 1)
    }
  }

  return result
}

export function arrangeAsTable<Item extends PositionedItem>(
  items: Item[],
  options: ArrangeOptions = {},
) {
  if (items.length === 0) return []
  const cardSize = options.cardSize ?? 210
  const gap = options.gap ?? 28
  const rowThreshold = options.rowThreshold ?? cardSize * 0.65
  const columns = Math.ceil(Math.sqrt(items.length))
  const step = cardSize + gap
  const origin = {
    x: Math.min(...items.map((item) => item.position.x)),
    y: Math.min(...items.map((item) => item.position.y)),
  }

  return sortBySpatialRows(items, cardSize, rowThreshold).map((item, index) => ({
    item,
    position: {
      x: origin.x + (index % columns) * step,
      y: origin.y + Math.floor(index / columns) * step,
    },
  }))
}
