/**
 * Which parts of a creature pop out of a token's ring besides its top half: limbs, weapons and wings that start above
 * the middle and hang down past the ring. Pure, on a coarse grid of the cut-out's opacity, so it can be tested.
 *
 * The top half (above the token's middle) always pops out. From there the selection spreads through the creature's
 * pixels that lie on or outside the ring (past its inner edge), so an arm reaching down beside the ring comes along,
 * and its hand is drawn over the ring rather than cut by it. It can't spread through the strip under the ring's
 * bottom, so legs and bodies leaving the bottom of the ring stay inside it, and a wide creature's outline doesn't
 * wrap all the way around.
 */

export type PopOutGrid = {
  /** Whether each cell is the creature (row by row, width × height). */
  opaque: ArrayLike<number | boolean>
  width: number
  height: number
  /** A cell's center in design space relative to the token's center (y grows downward). */
  toDesign: (x: number, y: number) => { x: number; y: number }
  /** The ring's inner radius in design pixels. */
  inner: number
}

/** How wide the strip under the ring that the selection can't cross is, as a share of the inner radius on each side. */
export const underRingShare = 0.5

/** The cells below the token's middle that pop out with the top half: 1 for each, row by row. */
export function hangingParts({ opaque, width, height, toDesign, inner }: PopOutGrid) {
  const count = width * height
  const open = new Uint8Array(count)
  const mask = new Uint8Array(count)
  const queue: number[] = []
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      if (!opaque[index]) continue
      const point = toDesign(x, y)
      // Outside the ring's inner edge (on the ring band or past it), and not in the strip under the ring.
      const outside = Math.hypot(point.x, point.y) > inner
      const underRing = point.y > 0 && Math.abs(point.x) < inner * underRingShare
      if (!outside || underRing) continue
      open[index] = 1
      // The top half pops out anyway; it is where the spreading starts.
      if (point.y <= 0) {
        mask[index] = 1
        queue.push(index)
      }
    }
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head]
    const x = index % width
    const y = (index - x) / width
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx,
          ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const next = ny * width + nx
        if (!open[next] || mask[next]) continue
        mask[next] = 1
        queue.push(next)
      }
  }
  // Only the cells below the middle matter; the top half is selected whole.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) if (mask[y * width + x] && toDesign(x, y).y <= 0) mask[y * width + x] = 0
  return mask
}
