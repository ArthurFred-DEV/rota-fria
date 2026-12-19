const px = n => 48 + n * 24
const point = (x, y) => [px(x), px(y)]

export { drawCity } from './city.js'

function roundedPath(points) {
  let d = 'M' + points[0]
  for (let j=1; j<points.length-1; j++) {
    const [x,y] = points[j]
    const inset = ([a,b]) => [x + 8*Math.sign(a-x), y + 8*Math.sign(b-y)]
    d += 'L' + inset(points[j-1]) + 'Q' + points[j] + ' ' + inset(points[j+1])
  }
  return d + 'L' + points.at(-1)
}

// Cross on the bridge selected by the solver. A chevron marks the longest segment of each leg.
export function routeLines(layer, rows, stops, wasm, color) {
  const fromBase = [10, ...rows.map(r => r.id), 10]
  const lines = [], arrows = []
  for (let i = 1; i < fromBase.length; i++) {
    const a = fromBase[i-1], b = fromBase[i]
    const first = stops[a], last = stops[b], bridge = wasm.bridgeY(a,b)
    const via = bridge < 0 ? last.y : bridge
    const points = [point(first.x,first.y), point(first.x,via), point(last.x,via), point(last.x,last.y)]
      .filter((p,j,all) => !j || p[0]!==all[j-1][0] || p[1]!==all[j-1][1])
    let length = 0, arrow = ''
    for (let j = 1; j < points.length; j++) {
      const [x,y] = points[j-1], [u,v] = points[j]
      const d = Math.hypot(u-x,v-y)
      if (d < 32 || d <= length) continue
      length = d
      const angle = Math.atan2(v-y,u-x) * 180 / Math.PI
      arrow = `<path d="M-3 -3L2 0L-3 3" transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${angle})"/>`
    }
    lines.push(roundedPath(points))
    arrows.push(arrow)
  }
  const path = lines.join(' ')
  layer.innerHTML = `<g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${path}" stroke="#fff" stroke-width="11"/>
      <path d="${path}" stroke="${color}" stroke-width="7.5"/>
      <g stroke="white" stroke-width="2.2">${arrows.join('')}</g>
    </g>`
}

export function markers(layer, rows, stops, label) {
  const {x,y} = stops[10]
  let html = `<g class="base" transform="translate(${point(x,y)})"><g class="glyph">
    <title>Base</title>
    <rect x="-17" y="-17" width="34" height="34" rx="8" fill="#111f35" stroke="white" stroke-width="3"/>
    <path d="M-9 8V-4L0-9L9-4V8H5V-1H-5V8Z M-3 3H3M-3 7H3" stroke="#a5e6ff" fill="none" stroke-width="2"/>
  </g></g>`
  rows.forEach(({id},index) => {
    const p = stops[id]
    const color = id % 2 ? 'var(--drop)' : 'var(--pick)'
    const crowded = stops.some((q,i) => i !== id && Math.hypot(q.x-p.x,q.y-p.y) < 3)
    html += `<g class="pin" data-id="${id}" tabindex="0" role="button"
        aria-label="Editar ${label(id)}" transform="translate(${point(p.x,p.y)})">
      <title>${label(id)}</title>
      <g class="${crowded ? 'compact' : 'glyph'}">
      <circle r="21" fill="transparent" class="emphasis" stroke="#111f35" stroke-width="2"/>
      <circle r="17" fill="${color}" stroke="white" stroke-width="3"/>
      <text y="5" text-anchor="middle" fill="white" style="font:800 15px Manrope">${index+1}</text>
      </g></g>`
  })
  layer.innerHTML = html
}

export function pointerPosition(map, event) {
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(map.getScreenCTM().inverse())
  return [p.x,p.y].map((v,i) => Math.max(0, Math.min(i ? 20 : 32, Math.round((v-48)/24))))
}

export function moveMarker(pin, x, y, invalid) {
  pin.setAttribute('transform', 'translate(' + point(x,y) + ')')
  pin.classList.toggle('invalid', invalid)
}
