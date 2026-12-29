// All artwork is vector. Outline bundled fonts so Linux builds and unfurls
// have identical typography without fetching fonts or using system fallbacks.
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { openSync } from "fontkit"
import { Resvg } from "@resvg/resvg-js"

const out = process.argv[2]
const save = (file, data) => writeFileSync(join(out, file), data)
const mark = readFileSync("public/mark.svg", "utf8").match(/<path[^>]+\/>/)[0]
const face = openSync(
  "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-italic.woff2",
)
const mono = openSync(
  "node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
)
const orange = "#ff743d"
const blue = "#77bdff"

function lettering(font, message, size, x, y, fill, spacing = 0) {
  const { glyphs, positions } = font.layout(message)
  const scale = size / font.unitsPerEm
  let cursor = 0
  const paths = glyphs.map((glyph, i) => {
    const p = positions[i]
    const path = glyph.path.toSVG()
    const element = path
      ? `<path transform="translate(${cursor + p.xOffset} ${p.yOffset})" d="${path}"/>`
      : ""
    cursor += p.xAdvance + spacing / scale
    return element
  })
  return `<g fill="${fill}" transform="translate(${x} ${y}) scale(${scale} -${scale})">${paths.join("")}</g>`
}

function vehicle(x, y, angle, paint) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${paint}">
    <path d="M-150 0H-28" fill="none" stroke="${paint}" stroke-width="2" opacity=".5"/>
    <rect x="-32" y="-19" width="64" height="38" rx="5" fill="#080d14" stroke="${paint}" stroke-width="2"/>
    <path d="M-28-14h55M-28 14h55" stroke="${paint}" stroke-dasharray="3 2" stroke-width="6"/>
    <rect x="-26" y="-10" width="52" height="20" rx="3"/>
    <rect x="-16" y="-11" width="25" height="22" rx="6" stroke="#121922" stroke-width="3"/>
    <path d="M-7-4h8v8h-8z" fill="#16202c"/>
    <path d="M6 0h32" stroke="#111921" stroke-width="8"/>
    <path d="M6 0h32" stroke="#fff3d7" stroke-width="4"/>
  </g>`
}

function convoy(paint) {
  return `<g fill="none" stroke="${paint}">
    <path d="M-250-124H95Q160-124 196-52L215-23H362Q409-23 450-92L506-172" stroke-dasharray="9 9" stroke-width="3"/>
    <circle cx="506" cy="-172" r="15" stroke-width="3"/><circle cx="506" cy="-172" r="5" fill="${paint}"/>
    </g>${vehicle(39, -124, 0, paint)}${vehicle(133, -117, 20, paint)}${vehicle(224, -23, 0, paint)}${vehicle(328, -23, 0, paint)}`
}

const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <title>Traffic Challenge — RTS pathfinding benchmark</title>
  <defs>
    <pattern id="grid" width="42" height="42" patternUnits="userSpaceOnUse">
      <path d="M0 42V0H42" fill="none" stroke="#465460" stroke-width="1"/>
      <circle r="2" fill="#72818d"/>
    </pattern>
    <pattern id="barrier" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
      <rect width="14" height="14" fill="#131920"/><rect width="5" height="14" fill="#212b36"/>
    </pattern>
    <linearGradient id="fade"><stop offset=".495" stop-color="#0c0e11"/><stop offset=".66" stop-color="#0c0e11" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#1b2530"/>
  <g transform="translate(925 315) rotate(-32) scale(.87)">
    <rect x="-700" y="-700" width="1400" height="1400" fill="url(#grid)"/>
    <path d="M-76-720V-62Q-76-54-68-54H68Q76-54 76-62V-720M-76 720V62Q-76 54-68 54H68Q76 54 76 62V720" fill="url(#barrier)" stroke="#5a6c7c" stroke-width="3"/>
    <g transform="translate(-272 0)">${convoy(orange)}</g>
    <g transform="rotate(180) translate(-272 0)">${convoy(blue)}</g>
  </g>
  <rect width="1200" height="630" fill="url(#fade)"/>
  <g transform="translate(73 78) scale(1.32)" fill="${orange}">${mark}</g>
  ${lettering(mono, "RTS PATHFINDING BENCHMARK", 22, 164, 109, "#d5dde8", 1.3)}
  ${lettering(face, "TRAFFIC", 143, 68, 277, "#f9fafb", -2)}
  ${lettering(face, "CHALLENGE", 143, 68, 407, orange, -2)}
  <path d="M77 471H576" stroke="#3a444e" stroke-width="2"/>
  ${lettering(mono, "Live demo   /   100,000 units   /   Wasm", 22, 76, 533, "#d5dde8")}
</svg>`
const icon = (
  maskable = false,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="${maskable ? 0 : 14}" fill="#101319"/>
  <g transform="${maskable ? "translate(10.4 15.8) scale(.9)" : "translate(4.4 11.3) scale(1.15)"}" fill="${orange}">${mark}</g>
</svg>`
const png = (svg, width) =>
  new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng()
save("social.svg", card)
save("social.png", png(card, 1200))
save("favicon.svg", icon())
save("apple-touch-icon.png", png(icon(true), 180))
save("icon-192.png", png(icon(true), 192))
save("icon-512.png", png(icon(true), 512))
// ICO directory with PNG-encoded entries for browser tabs and desktop shortcuts.
const sizes = [16, 32, 48]
const directory = Buffer.alloc(6 + 16 * sizes.length)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(sizes.length, 4)
let offset = directory.length
const entries = sizes.map((width, index) => {
  const image = png(icon(), width)
  const pos = 6 + index * 16
  directory[pos] = directory[pos + 1] = width
  directory.writeUInt16LE(1, pos + 4)
  directory.writeUInt16LE(32, pos + 6)
  directory.writeUInt32LE(image.length, pos + 8)
  directory.writeUInt32LE(offset, pos + 12)
  offset += image.length
  return image
})
save("favicon.ico", Buffer.concat([directory, ...entries]))
