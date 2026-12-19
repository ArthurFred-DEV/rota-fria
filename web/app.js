import { drawCity, routeLines, markers, moveMarker, pointerPosition } from './map.js'

const $ = id => document.getElementById(id)
const letter = id => 'ABCDE'[Math.floor(id/2)]
const stopLabel = id => (id % 2 ? 'Entrega ' : 'Coleta ') + letter(id)
const pad = n => String(n).padStart(2, '0')
const clock = minutes => pad(8 + Math.floor(minutes/60)) + ':' + pad(minutes%60)
const toMinutes = time => {
  const [h,m] = time.split(':').map(Number)
  return (h-8)*60 + m
}

let wasm, data, stops, exact, greedy, editing
let strategy = 'exact'

// The only source of scheduling decisions is route.zig. The browser reads
// packed rows directly from linear memory after each synchronous solve.
function report(offset) {
  const [total, moving, waiting, misses] = data.slice(offset,offset+4)
  const rows = Array.from({length:10}, (_,i) => {
    const start = offset + 4 + i*4
    const [id, at, late, cargo] = data.slice(start,start+4)
    return {id, at, late, cargo}
  })
  return {total, moving, waiting, misses, rows}
}

function calculate() {
  const result = wasm.solve(Number($('capacity').value))
  if (result < 0) throw new Error('Parâmetros inválidos para o cálculo.')
  stops = Array.from({length:11}, (_,i) => {
    const [x,y,open,close] = data.slice(i*4,i*4+4)
    return {x,y,open,close}
  })
  if (!exact && result) strategy = 'exact'
  exact = result ? report(48) : null
  greedy = report(104)
  if (!exact) strategy = 'greedy'
  draw()
}

function reset() {
  setZoom(1)
  $('capacity').value = String(wasm.preset(Number($('scenario').value)))
  strategy = 'exact'
  calculate()
}

function row({id, at, late, cargo}, index) {
  const {open,close} = stops[id]
  const capacity = Number($('capacity').value)
  const bars = Array.from({length:capacity},(_,i) =>
    '<i' + (i<cargo ? ' class="loaded"' : '') + '></i>').join('')
  return `<button class="row${id%2?' delivery':''}${late?' late':''}" data-id="${id}">
    <span class="stop"><span class="sequence">${index+1}</span>
      <span>${stopLabel(id)}<small>${clock(open)} – ${clock(close)}</small></span>
    </span>
    <time>${clock(at)}${late ? '<small>+'+late+' min</small>' : ''}</time>
    <span class="cargo">${cargo}<span class="gauge" aria-hidden="true">${bars}</span></span>
  </button>`
}

function draw() {
  const selected = strategy === 'exact' ? exact : greedy
  $('exact').disabled = !exact
  $('exact').querySelector('span').textContent = exact ? exact.total + ' min' : 'Inviável'
  $('greedy').querySelector('span').textContent = greedy.total + ' min'
  for (const key of ['exact','greedy']) $(key).setAttribute('aria-pressed', key === strategy)
  $('notice').textContent = exact ? '' :
    'Nenhuma rota cumpre todos os prazos. O mapa mostra a alternativa do vizinho mais próximo. Ajuste os horários, as posições ou a capacidade.'
  const difference = exact ? greedy.total - exact.total : 0
  $('diff').classList.toggle('alert', greedy.misses > 0)
  if (strategy === 'greedy' && difference > 0 && !greedy.misses) {
    $('diff').textContent = '+' + difference + ' min sobre a ótima'
  } else {
    $('diff').textContent = greedy.misses
      ? 'Vizinho com ' + greedy.misses + (greedy.misses > 1 ? ' atrasos' : ' atraso')
      : difference ? 'Economia de ' + difference + ' min' : 'Mesmo tempo de retorno'
  }
  $('status').classList.toggle('alert', selected.misses > 0)
  $('status').textContent = selected.misses
    ? selected.misses + (selected.misses === 1 ? ' atraso' : ' atrasos')
    : 'Tudo no prazo'
  $('end').textContent = clock(selected.total)
  $('drive').textContent = selected.moving + ' min'
  $('wait').textContent = selected.waiting + ' min'
  $('service').textContent = (selected.total - selected.waiting - selected.moving) + ' min'
  $('count').textContent = data[44] + ' estados avaliados · Zig + Wasm'
  $('rows').innerHTML = selected.rows.map(row).join('')
  updateCompass()
  routeLines($('route'), selected.rows, stops, wasm, strategy==='exact' ? '#195be3' : '#7648ac')
  markers($('pins'), selected.rows, stops, stopLabel)
  document.querySelectorAll('[data-id]').forEach(el => {
    const siblings = document.querySelectorAll('[data-id="' + el.dataset.id + '"]')
    const highlight = state => siblings.forEach(s => s.classList.toggle('highlight',state))
    el.addEventListener('pointerenter', () => highlight(true))
    el.addEventListener('pointerleave', () => highlight(false))
    el.addEventListener('focus', () => highlight(true))
    el.addEventListener('blur', () => highlight(false))
    if (el.classList.contains('row')) el.onclick = () => edit(+el.dataset.id)
  })
}

function edit(id) {
  editing = id
  const s = stops[id]
  $('open').value = clock(s.open)
  $('close').value = clock(s.close)
  $('x').value = s.x
  $('y').value = s.y
  $('error').textContent = ''
  $('place').textContent = stopLabel(id)
  $('order').textContent = 'Pedido ' + letter(id) + ' · 1 caixa · 4 min de atendimento'
  $('edit').showModal()
}

function invalid(id, x, y) {
  if (x > 14 && x < 18) return 'Essa coluna fica no canal. Use X de 0 a 14 ou de 18 a 32.'
  if (stops.some((s,i) => i !== id && s.x === x && s.y === y)) return 'Esse endereço já está ocupado.'
  return ''
}

$('fields').onsubmit = event => {
  event.preventDefault()
  const open = toMinutes($('open').value), close = toMinutes($('close').value)
  const x = $('x').valueAsNumber, y = $('y').valueAsNumber
  const problem = invalid(editing,x,y) || (open > close && 'O horário final precisa ser igual ou posterior à abertura.')
  if (problem) {
    $('error').textContent = problem
    return
  }
  data.set([x,y,open,close], editing*4)
  $('edit').close()
  calculate()
  document.querySelector('.row[data-id="' + editing + '"]').focus({preventScroll:true})
}

// Keep the actual street coordinates fixed while navigating the drawing.
const map = $('map')
let zoom = 1, centerX = 432, centerY = 288, pan
const clamp = (value, max) => Math.max(-max,Math.min(max,value))
function updateCompass() {
  const rect = map.getBoundingClientRect()
  const matrix = map.getScreenCTM()
  document.querySelector('.compass').hidden = stops?.some(stop => {
    const p = new DOMPoint(48+stop.x*24,48+stop.y*24).matrixTransform(matrix)
    return rect.right-p.x < 66 && p.y-rect.top < 86
  }) ?? false
}
function setZoom(value) {
  zoom = Math.max(1,Math.min(3,value))
  const w = 864/zoom, h = 576/zoom
  centerX = 432 + clamp(centerX-432,432-w/2)
  centerY = 288 + clamp(centerY-288,288-h/2)
  map.setAttribute('viewBox',[centerX-w/2,centerY-h/2,w,h].join(' '))
  map.classList.toggle('zoomed',zoom > 1)
  map.style.setProperty('--marker-size',Math.max(1,1.75/zoom))
  $('fit').disabled = $('out').disabled = zoom === 1
  $('in').disabled = zoom === 3
  $('dragHint').textContent = zoom > 1 ? 'Arraste o mapa para navegar' : 'Arraste os pontos para mover as paradas'
  updateCompass()
}
$('in').onclick = () => setZoom(zoom + .5)
$('out').onclick = () => setZoom(zoom - .5)
$('fit').onclick = () => setZoom(1)
new ResizeObserver(updateCompass).observe(map)
map.onpointerdown = event => {
  if (zoom === 1 || event.button !== 0 || drag || pan || event.target.closest('.pin')) return
  pan = {x:centerX,y:centerY,sx:event.clientX,sy:event.clientY,pointer:event.pointerId}
  map.setPointerCapture(event.pointerId)
}
map.onpointermove = event => {
  if (!pan || event.pointerId !== pan.pointer) return
  const scale = map.getScreenCTM().a
  centerX = pan.x-(event.clientX-pan.sx)/scale
  centerY = pan.y-(event.clientY-pan.sy)/scale
  setZoom(zoom)
}
map.onlostpointercapture = event => {
  if (event.pointerId === pan?.pointer) pan = null
}

let drag
const pins = $('pins')
pins.onkeydown = event => {
  if (['Enter',' '].includes(event.key) && event.target.matches('.pin')) {
    event.preventDefault()
    edit(+event.target.dataset.id)
  }
}

pins.onpointerdown = event => {
  const pin = event.target.closest('.pin')
  if (!pin || drag || pan || event.button !== 0) return
  const id = +pin.dataset.id
  drag = {pin, id, pointer:event.pointerId, sx:event.clientX, sy:event.clientY}
  pin.setPointerCapture(event.pointerId)
}
pins.onpointermove = event => {
  if (!drag || event.pointerId !== drag.pointer) return
  if (!drag.moved && Math.hypot(event.clientX-drag.sx, event.clientY-drag.sy) < 5) return
  drag.moved = true
  const [x,y] = pointerPosition($('map'),event)
  drag.pin.classList.add('moving')
  moveMarker(drag.pin,x,y,Boolean(invalid(drag.id,x,y)))
}
pins.onpointerup = event => {
  if (!drag || event.pointerId !== drag.pointer) return
  const {moved,id} = drag
  drag = null
  if (!moved) return edit(id)
  const [x,y] = pointerPosition($('map'),event)
  const problem = invalid(id,x,y)
  if (problem) {
    draw()
    $('notice').textContent = problem + ' A parada voltou ao endereço anterior.'
    return
  }
  data.set([x,y],id*4)
  calculate()
}
pins.onlostpointercapture = event => {
  if (drag && event.pointerId === drag.pointer) {
    drag = null
    draw()
  }
}

$('cancel').onclick = () => $('edit').close()
$('help').onclick = () => $('instructions').showModal()
$('ok').onclick = () => $('instructions').close()
const controls = document.querySelectorAll('.controls select,.controls button,.strategy button')
controls.forEach(control => {control.disabled = true})
try {
  const response = await fetch(new URL('./route.wasm',import.meta.url))
  if (!response.ok) throw new Error('Módulo não encontrado.')
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer())
  wasm = instance.exports
  data = new Int32Array(wasm.memory.buffer,wasm.data(),160)
  drawCity($('city'))
  controls.forEach(control => {control.disabled = false})
  $('scenario').onchange = reset
  $('capacity').onchange = calculate
  $('reset').onclick = reset
  for (const key of ['exact','greedy']) $(key).onclick = () => {strategy=key;draw()}
  reset()
} catch (error) {
  $('notice').textContent = 'Não foi possível iniciar o otimizador. Verifique a conexão e recarregue a página.'
  console.error(error)
}
