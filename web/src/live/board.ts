import type { Camera } from "./camera"
import type { World } from "./engine"

import { colors, sprites, pickSquad } from "./units"
export type Point = { x: number; y: number }

function landscape(w: World) {
  const map = document.createElement("canvas")
  map.width = w.width * 2
  map.height = w.height * 2
  const c = map.getContext("2d")!
  c.scale(2, 2)
  const surface = c.createLinearGradient(0, 0, w.width, w.height)
  surface.addColorStop(0, "#243440")
  surface.addColorStop(1, "#18232d")
  c.fillStyle = surface
  c.fillRect(0, 0, w.width, w.height)
  const side = w.cell
  c.fillStyle = "#b0d9ff18"
  for (let i = 0; i < w.cols; i += 4) c.fillRect(i * side, 0, 1, w.height)
  for (let j = 0; j < w.rows; j += 4) c.fillRect(0, j * side, w.width, 1)
  c.fillStyle = "#b7d5ed4d"
  for (let i = 0; i < w.cols; i += 8)
    for (let j = 0; j < w.rows; j += 8) {
      c.fillRect(i * side - 2, j * side, 5, 1)
      c.fillRect(i * side, j * side - 2, 1, 5)
    }
  // Paint the terrain once, outlining only exposed edges of solid tiles.
  for (let j = 0; j < w.rows; j++)
    for (let i = 0; i < w.cols; i++) {
      const n = j * w.cols + i
      if (!w.walls[n]) continue
      const x = i * side,
        y = j * side
      c.fillStyle = "#0f151c"
      c.fillRect(x, y, side, side)
      c.strokeStyle = "#1d2833"
      c.lineWidth = 0.8
      c.beginPath()
      c.moveTo(x, y + side)
      c.lineTo(x + side, y)
      c.stroke()
      c.fillStyle = "#758697"
      if (!w.walls[n - w.cols]) c.fillRect(x, y, side, 2)
      if (!w.walls[n + w.cols]) c.fillRect(x, y + side - 2, side, 2)
      if (!i || !w.walls[n - 1]) c.fillRect(x, y, 2, side)
      if (i === w.cols - 1 || !w.walls[n + 1]) c.fillRect(x + side - 2, y, 2, side)
    }
  return map
}

export function board(canvas: HTMLCanvasElement, w: World, camera: Camera) {
  const c = canvas.getContext("2d")!
  const map = landscape(w)
  const icons = sprites(w.units)
  let visible = w.units
  const traces = w.units.map(() => new Float32Array(40))
  let head = 0,
    length = 0,
    last = -1
  function resize() {
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
  }
  resize()
  function point(clientX: number, clientY: number) {
    const { scale, left, top } = camera.transform(canvas.width, canvas.height)
    const rect = canvas.getBoundingClientRect()
    const p = {
      x: (((clientX - rect.left) * canvas.width) / rect.width - left) / scale,
      y: (((clientY - rect.top) * canvas.height) / rect.height - top) / scale,
    }
    if (
      clientX < rect.left ||
      clientX >= rect.right ||
      clientY < rect.top ||
      clientY >= rect.bottom ||
      !(p.x >= 0 && p.y >= 0 && p.x < w.width && p.y < w.height)
    )
      return null
    return p
  }
  function pick(p: Point, touch: boolean) {
    const { scale } = camera.transform(canvas.clientWidth, canvas.clientHeight)
    return pickSquad(visible, p.x, p.y, (touch ? 10 : 3) / scale)
  }
  function draw(
    tick: number,
    poses: World["units"],
    group: number,
    cursor: Point | null,
    preview: Float32Array | null,
    highlight?: number,
  ) {
    visible = poses
    if (tick < last || tick - last > 12) {
      length = head = 0
      last = -1
    }
    if (last < 0 || tick - last >= 3) {
      for (let i = 0; i < traces.length; i++) {
        traces[i][head] = w.units[i].x
        traces[i][head + 1] = w.units[i].y
      }
      last = tick
      head = (head + 2) % 40
      length = Math.min(length + 2, 40)
    }
    const { scale, left, top } = camera.transform(canvas.width, canvas.height)
    c.resetTransform()
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(scale, 0, 0, scale, left, top)
    c.drawImage(map, 0, 0, w.width, w.height)
    const pixel = canvas.width / canvas.clientWidth / scale
    const focus = highlight ?? group
    let centerX = 0,
      centerY = 0,
      count = 0
    for (let i = 0; i < w.units.length; i++) {
      const a = visible[i],
        color = colors[a.group]
      if (a.group === group) {
        centerX += a.x
        centerY += a.y
        count++
      }
      if (a.status === 3) continue
      const selected = a.group === group
      c.strokeStyle = color
      c.lineWidth = selected ? 2 : 1.4
      c.globalAlpha = selected ? (preview?.[0] ? 0.22 : 1) : 0.7
      c.beginPath()
      c.arc(a.gx, a.gy, a.kind === "infantry" ? 2.3 : 6, 0, Math.PI * 2)
      c.stroke()
      c.fillStyle = color
      c.fillRect(a.gx - 1, a.gy - 1, 2, 2)
      // Discrete fading positions leave air between vehicles in the same lane.
      const trail = traces[i]
      const size = Math.min(2 * pixel, 2.5)
      for (let j = length; j > 0; j -= 4) {
        const k = (head + 40 - j) % 40
        c.globalAlpha = (selected ? 0.34 : 0.17) * (1 - j / 42)
        c.fillRect(trail[k] - size / 2, trail[k + 1] - size / 2, size, size)
      }
    }
    c.globalAlpha = 1
    if (cursor && count && preview?.[0]) {
      c.save()
      c.strokeStyle = colors[group] + "ab"
      c.setLineDash([4 * pixel, 5 * pixel])
      c.lineWidth = 1.5 * pixel
      c.beginPath()
      c.moveTo(centerX / count, centerY / count)
      c.lineTo(cursor.x, cursor.y)
      c.stroke()
      c.restore()
    }
    for (let i = 0; i < w.units.length; i++) {
      const a = visible[i],
        icon = icons[i],
        l = a.halfLength
      c.save()
      c.translate(a.x, a.y)
      c.rotate(a.angle)
      const color = colors[a.group]
      const selected = a.group === focus && w.groups.length > 1
      const stuck = a.status === 2
      const b = a.halfWidth
      if (a.status === 3) c.globalAlpha = 0.6
      if (!icon) {
        c.fillStyle = stuck ? "#ff485c" : selected && highlight !== undefined ? "#fff" : color
        c.beginPath()
        c.arc(0, 0, l, 0, Math.PI * 2)
        c.fill()
        if (l > 2 * pixel) {
          c.fillStyle = "#13212d"
          c.fillRect(0, -0.25 * l, 0.8 * l, 0.5 * l)
        }
      } else if (a.halfWidth < 5 * pixel) {
        // Track and turret detail aliases at phone scale. Keep the real hull
        // size and a high-contrast nose so heading stays readable.
        c.fillStyle = "#09121a"
        c.fillRect(-l, -b, 2 * l, 2 * b)
        c.fillStyle = color
        const rim = Math.min(0.75 * pixel, b * 0.32)
        c.fillRect(-l + rim, -b + rim, 2 * (l - rim), 2 * (b - rim))
        c.fillStyle = "#102536"
        c.fillRect(-l * 0.5, -b * 0.5, l * 0.7, b)
        c.fillStyle = "#fff1cb"
        c.fillRect(l * 0.4, -rim, l * 0.6 - rim, 2 * rim)
      } else {
        c.drawImage(icon.canvas, -icon.width / 2, -icon.height / 2, icon.width, icon.height)
      }
      // Keep every stroke inside the physical footprint, even at phone scale.
      if (icon && (selected || stuck)) {
        const line = Math.min(b * 0.28, Math.max(0.9, pixel * (stuck ? 1.8 : 1)))
        const x = l - line / 2,
          y = b - line / 2
        c.strokeStyle = stuck ? "#ff485c" : highlight !== undefined ? "#ffffff" : "#fff0cf"
        c.lineWidth = line
        if (stuck) {
          c.strokeRect(-x, -y, 2 * x, 2 * y)
        } else {
          c.beginPath()
          for (const sx of [-1, 1])
            for (const sy of [-1, 1]) {
              c.moveTo(sx * x * 0.68, sy * y)
              c.lineTo(sx * x, sy * y)
              c.lineTo(sx * x, sy * y * 0.5)
            }
          c.stroke()
        }
      }
      c.restore()
    }
    if (cursor && preview) {
      const color = colors[group]
      const valid = !!preview[0]
      c.lineWidth = Math.max(1.8, pixel * 1.2)
      for (let i = 1; i < preview.length; i += 3) {
        const px = preview[i],
          py = preview[i + 1],
          blocked = preview[i + 2]
        const ink = blocked ? "#ff6573" : color
        c.fillStyle = ink + "45"
        c.strokeStyle = ink
        c.beginPath()
        c.arc(px, py, 7, 0, Math.PI * 2)
        c.fill()
        c.stroke()
        if (blocked) {
          c.beginPath()
          c.moveTo(px - 4, py - 4)
          c.lineTo(px + 4, py + 4)
          c.moveTo(px - 4, py + 4)
          c.lineTo(px + 4, py - 4)
          c.stroke()
        }
      }
      c.save()
      c.translate(cursor.x, cursor.y)
      c.scale(pixel, pixel)
      c.strokeStyle = valid ? "#ffffff" : "#ff6573"
      c.lineWidth = 2
      c.beginPath()
      c.arc(0, 0, 10, 0, Math.PI * 2)
      for (let i = 0; i < 4; i++) {
        c.moveTo(6, 0)
        c.lineTo(15, 0)
        c.rotate(Math.PI / 2)
      }
      c.stroke()
      c.restore()
    }
  }
  function pan(dx: number, dy: number) {
    const { scale } = camera.transform(canvas.clientWidth, canvas.clientHeight)
    if (scale) camera.pan(dx / scale, dy / scale)
  }
  return {
    resize,
    point,
    draw,
    pan,
    pick,
    resetTrails() {
      last = -1
      length = head = 0
    },
  }
}
