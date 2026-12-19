const px = n => 48 + n * 24
const point = (x, y) => [px(x), px(y)]

// Fixed scenery, entirely in SVG. Every road intersection is a valid
// location except the river. The three bridges match the Zig street model.
export function drawCity(layer) {
  const parts = ['<rect width="864" height="576" fill="#fdfcf6"/>']
  function block(x, y, w, h, color, r = 2) {
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`)
  }
  const districts = ['#e4e6da', '#e5e8dc', '#e5e6df', '#e8e9e1', '#e2e5dd']
  for (let j = -2; j < 22; j++) {
    for (let i = -2; i < 34; i++) {
      if (i > 13 && i < 18) continue
      const seed = (i + 3) * (j + 6) + 19 * j + 53
      const x = px(i), y = px(j)
      const inset = i % 6 === 0 ? 4 : 2
      const top = j % 5 === 0 ? 4 : 2
      block(x + inset, y + top, 22 - inset, 22 - top, districts[seed % districts.length])
      if (seed % 4) block(x + 6, y + 6, 7 + seed % 6, 6 + seed % 5, '#dbded4')
    }
  }
  const parks = [[0,1,2,2], [4,8,3,2], [11,6,2,2], [0,14,3,3], [9,18,3,2], [19,0,3,2],
    [26,5,2,2], [30,8,3,3], [19,12,3,2], [24,18,2,3], [30,17,2,1]]
  for (const [x,y,w,h] of parks) {
    for (let a = x; a < x+w; a++) {
      for (let b = y; b < y+h; b++) {
        block(px(a)+1.5, px(b)+1.5, 21, 21, '#c3dbb9')
        for (let i = 0; i < 4; i++) {
          const cx = px(a) + 5 + (a*17 + b*3 + i*7) % 15
          const cy = px(b) + 5 + (b*17 + a*4 + i*9) % 14
          block(cx-3, cy-3, 6, 6, i%2 ? '#98bf95' : '#afd0a0', 3)
        }
      }
    }
  }
  block(392, 0, 80, 576, '#91c3cb')
  block(396, 0, 72, 576, '#a7d6de')
  for (let i = 0; i < 42; i++) {
    block(399 + (i*31)%49, i*14, 6+(i*13)%13, 2, '#c7e7e8')
  }
  for (const y of [3,10,17]) {
    block(382, px(y)-8, 100, 16, '#b5c2b7')
    block(380, px(y)-6, 104, 12, '#fffdf8')
  }
  parts.push('<g fill="#73867a" style="font:600 12px Manrope;letter-spacing:2px" text-anchor="middle">')
  for (const [x,y,label] of [[180,30,'VILA ALTA'], [260,156,'JARDINS'], [120,288,'CENTRO'],
    [280,412,'BELA VISTA'], [638,70,'SÃO BENTO'], [669,346,'INDUSTRIAL'], [578,530,'VILA SUL']]) {
    parts.push(`<text x="${x}" y="${y}" paint-order="stroke" stroke="#f6f7f2" stroke-width="3">${label}</text>`)
  }
  parts.push('<text transform="translate(436 370) rotate(-90)" fill="#3b818c">CANAL DO SUL</text></g>')
  layer.innerHTML = parts.join('')
}

// Draw a shortest orthogonal path, crossing on the bridge selected by
// the WebAssembly solver. A chevron marks the longest segment of each leg.
export function routeLines(layer, rows, stops, wasm, color) {
  const fromBase = [10, ...rows.map(r => r.id), 10]
  const lines = [], arrows = []
  for (let i = 1; i < fromBase.length; i++) {
    const a = fromBase[i-1], b = fromBase[i]
    const first = stops[a], last = stops[b], bridge = wasm.bridgeY(a,b)
    const via = bridge < 0 ? last.y : bridge
    const points = [point(first.x,first.y), point(first.x,via), point(last.x,via), point(last.x,last.y)]
    let length = 0, arrow = ''
    for (let j = 1; j < points.length; j++) {
      const [x,y] = points[j-1], [u,v] = points[j]
      const d = Math.hypot(u-x,v-y)
      if (d < 32 || d <= length) continue
      length = d
      const angle = Math.atan2(v-y,u-x) * 180 / Math.PI
      arrow = `<path d="M-3 -3L2 0L-3 3" transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${angle})"/>`
    }
    lines.push('M' + points.join('L'))
    arrows.push(arrow)
  }
  const path = lines.join(' ')
  layer.innerHTML = `<g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${path}" stroke="#fff" stroke-width="11"/>
      <path d="${path}" stroke="${color}" stroke-width="6.5"/>
      <g stroke="white" stroke-width="2.2">${arrows.join('')}</g>
    </g>`
}

export function markers(layer, rows, stops, label) {
  const {x,y} = stops[10]
  let html = `<g class="base" transform="translate(${point(x,y)})"><g class="glyph">
    <title>Base</title>
    <rect x="-17" y="-17" width="34" height="34" rx="8" fill="#153a31" stroke="white" stroke-width="3"/>
    <path d="M-9 8V-4L0-9L9-4V8H5V-1H-5V8Z M-3 3H3M-3 7H3" stroke="#e3ffa5" fill="none" stroke-width="2"/>
  </g></g>`
  rows.forEach(({id},index) => {
    const p = stops[id]
    const color = id % 2 ? 'var(--drop)' : 'var(--pick)'
    const crowded = stops.some((q,i) => i !== id && Math.hypot(q.x-p.x,q.y-p.y) < 3)
    html += `<g class="pin" data-id="${id}" tabindex="0" role="button"
        aria-label="Editar ${label(id)}" transform="translate(${point(p.x,p.y)})">
      <title>${label(id)}</title>
      <g class="${crowded ? 'compact' : 'glyph'}">
      <circle r="21" fill="transparent" class="emphasis" stroke="#112d23" stroke-width="2"/>
      <circle r="16" fill="${color}" stroke="white" stroke-width="3"/>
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
