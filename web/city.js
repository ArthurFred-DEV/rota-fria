// Porto Claro. The scenery extends into the bleed on wide displays. The
// playable street grid stays at 24 SVG units per block, starting at (48,48).
export function drawCity(layer) {
  let seed = 4723
  function random(n = 1) {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return seed / 4294967296 * n
  }
  const pick = colors => colors[Math.floor(random(colors.length))]
  const round = x => Math.round(x * 10)/10
  const paper = '#fffdf7'
  const parts = ['<rect x="-480" y="-96" width="1824" height="768" fill="'+paper+'"/>']
  // Batch the building footprints and vegetation into a handful of paths
  // so that dragging and zooming do not have to repaint thousands of nodes.
  const batches = new Map()
  function add(color, path) {
    if (!batches.has(color)) batches.set(color,[])
    batches.get(color).push(path)
  }
  function rect(x,y,w,h,c) {
    add(c, 'M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'z')
  }
  function circle(x,y,r,c) {
    const arc = 'a'+r+' '+r+' 0 1 0 '
    add(c, 'M'+round(x-r)+' '+round(y)+arc+(2*r)+' 0'+arc+(-2*r)+' 0')
  }
  function flush() {
    for(const [c,paths] of batches) parts.push('<path fill="'+c+'" d="'+paths.join('')+'"/>')
    batches.clear()
  }
  function tree(x,y,size=1) {
    const r = round((random(1.7)+1.2)*size)
    circle(x+.7,y+1,r,'#92b89a')
    circle(x,y,r,pick(['#89bd8f','#a2ca98','#78af89','#b6d59f']))
  }
  const plots = ['#eeeae1','#e9e5dd','#eae7df','#efede6']
  const roofs = ['#ddd8cf','#ded9cf','#d9d6ce','#d6d7d2','#e3d7ca']
  for(let i=-22;i<54;i++) {
    if(i>13 && i<18) continue
    for(let j=-6;j<26;j++) {
      const x=48+i*24, y=48+j*24
      const inset = i%4===0 ? 3 : 1.5
      const top = j%4===0 ? 3 : 1.5
      const tone = pick(roofs)
      rect(x+inset,y+top,22-inset,22-top,pick(plots))
      if(random()<.067) {
        rect(x+inset,y+top,22-inset,22-top,'#d5e6cb')
        for(let n=0;n<6;n++) tree(x+4+random(16),y+4+random(16))
      } else if(random()<.45) {
        const w = Math.floor(random(7))+8
        const h = Math.floor(random(6))+7
        const a = x+(random()>.5 ? 4 : 20-w)
        const b = y+(random()>.5 ? 4 : 20-h)
        rect(a,b,w,h,tone)
        rect(a,b===y+4 ? b+h : b-4,5,4,tone)
        if(random()<.6) tree(a===x+4 ? x+19 : x+5,y+17)
      } else {
        for(let n=0;n<4;n++) {
          const X = x+4+n%2*9, Y = y+4+Math.floor(n/2)*9
          if(random()<.85) rect(X,Y,Math.round(4+random(4)),Math.round(4+random(4)),pick(roofs))
          else if(random()<.65) tree(X+3,Y+2)
        }
      }
    }
  }
  flush()
  // Public gardens. Crossing paths remain aligned with the city grid.
  function park(x,y,w,h) {
    rect(x+3,y+3,w-6,h-6,'#c3dfb8')
    for(let i=x+24;i<x+w;i+=24) rect(i-1,y+3,2,h-6,'#e1efd4')
    for(let j=y+24;j<y+h;j+=24) rect(x+3,j-1,w-6,2,'#e1efd4')
    for(let i=0;i<w*h/42;i++) {
      const u = x+6+random(w-12), v = y+6+random(h-12)
      if(Math.abs((u+12)%24-12)>2 && Math.abs((v+12)%24-12)>2) tree(u,v,1.25)
    }
  }
  for(const p of [[-24,-24,120,168],[144,216,96,72],[288,168,72,72],
    [504,24,72,72],[648,-24,72,72],[792,144,120,144],[504,312,48,72],
    [240,480,96,72],[624,144,120,96],[576,168,48,48],[576,480,72,72],[-48,384,144,144],
    [96,408,48,48],[720,528,96,72],[936,72,144,48],[-192,144,120,96]]) park(...p)
  flush()
  parts.push(`
    <g fill="#96d2e1" stroke="#e4f0d6" stroke-width="4">
      <path d="M35-32Q0 10 17 45T57 107Q79 112 74 93T58 60Q33 42 48 33T72-22Z"/>
      <path d="M-14 431C4 412 43 409 44 429S11 437 24 455 54 457 60 469 48 501 16 493-30 452-14 431Z"/>
      <path d="M876 161Q805 168 820 205T847 228Q849 188 881 198Z"/>
    </g>
    <g fill="none" stroke="#f5f3dc" stroke-width="3">
      <path d="M0 82Q25 65 50 89T107 50M-30 425Q37 386 72 428T34 515M770 283L896 157"/>
      <path d="M147 219L237 285M237 219L147 285"/>
      <circle cx="192" cy="252" r="15" fill="#b6d3a8"/><circle cx="192" cy="252" r="8" fill="#84c7d9"/>
    </g>
    <g stroke="#f4faed" fill="#8dc7a7">
      <path d="M587 177h13v30h-13zm17 0h13v30h-13z"/>
      <path d="M587 192h30m-24-8v16m17-16v16m-23-16h30m-30 16h30"/>
    </g>
    <g transform="translate(684 192) scale(.91)">
      <rect x="-55" y="-34" width="110" height="68" rx="34" fill="#f7f5e6"/>
      <rect x="-49" y="-28" width="98" height="56" rx="28" fill="#dcad90"/>
      <rect x="-44" y="-23" width="88" height="46" rx="23" fill="#8ac596" stroke="#f7debf" stroke-width="2"/>
      <g stroke="#fffdea" fill="none" stroke-width="1.1">
        <path d="M-30-18h60v36h-60zm30 0v36m-30-27h9V9h-9m60-18h-9V9h9"/>
        <circle r="5.5"/>
      </g>
    </g>
  `)
  // Warehouse roofs, loading bays and two tank farms.
  for(let j=0;j<2;j++) {
    for(let i=0;i<4;i++) {
      const x=553+i*48, y=313+j*48
      rect(x+1,y+1,44,44,'#e2e2e3')
      if((i+j)%4===0) {
        for(let k=0;k<4;k++){
          const X=x+13+20*(k%2), Y=y+13+Math.floor(k/2)*20
          circle(X+1,Y+1,8,'#b1b9c0')
          circle(X,Y,8,'#f3f2ed')
          circle(X,Y,6,'#cbced2')
        }
      } else {
        for(let k=0;k<2;k++) {
          const X=x+5+19*k
          rect(X+1,y+6,16,29,'#b8c0c6')
          rect(X,y+5,16,29,'#d2d4db')
          rect(X,y+5,8,29,'#c0c9ce')
          for(let l=0;l<4;l++) rect(X+l*4,y+38,2,5,'#fafaf9')
        }
      }
    }
  }
  flush()
  // The railway frames the playable area. No additional river crossings.
  parts.push(`
    <g fill="none">
      <path id="rail" d="M-164-60L5 112Q26 131 26 167V509Q26 537 56 549L263 632M663 621L804 573Q839 563 839 523V335Q839 311 870 277L1064 75"/>
      <use href="#rail" stroke="#fffef7" stroke-width="11"/>
      <use href="#rail" stroke="#b8bab5" stroke-width="6"/>
      <use href="#rail" stroke="#fffef7" stroke-width="3.5" stroke-dasharray="6 2"/>
      <path d="M-155-48L-13 102Q10 125 10 157V309L-91 408Q-104 422-104 450V620M853 675V464Q853 415 877 391L1125 143" stroke="#fff" stroke-width="13"/>
    </g>
  `)
  const roads = 'M-450 120H388M476 120H1314M-450 288H388M476 288H1314M-450 456H388M476 456H1314M120-96V672M264-96V672M384-96V672M480-96V672M552-96V672M744-96V672'
  parts.push('<path d="'+roads+'" stroke="#fffefa" stroke-width="10"/>',
    '<path d="'+roads+'" stroke="#f7e4b4" stroke-width="5"/>')
  for(let j=0;j<576;j+=9) {
    if(j%24<4 || j%24>20) continue
    for(const x of [114,270,378,486,750]) tree(x,j,.79)
  }
  flush()
  // The banks meander only within non-addressable columns 15–17.
  parts.push(`
    <defs>
      <path id="water" d="M390-100V24Q388 53 401 78T399 158Q389 185 389 212V260Q389 295 402 321T405 391Q396 417 390 467V676H474V555Q474 513 461 468T462 406Q475 382 475 341V271Q475 243 462 219T468 132Q476 112 475 87V-100Z"/>
      <clipPath id="channel"><use href="#water"/></clipPath>
    </defs>
    <rect x="389" y="-96" width="86" height="768" fill="#badba9"/>
    <use href="#water" stroke="#fff7df" stroke-width="5" fill="#86c9e4"/>
    <use href="#water" clip-path="url(#channel)" fill="none" stroke="#a6dcee" stroke-width="13"/>
    <g clip-path="url(#channel)">
  `)
  for(let i=0;i<160;i++) rect(Math.round(390+random(86)),Math.round(random(576)),Math.round(3+random(14)),1,'#aadaec')
  flush()
  parts.push('</g>')
  for(const y of [120,288,456]) {
    parts.push(`<g transform="translate(432 ${y})">
      <path d="M-43 6H43" stroke="#649fb4" stroke-width="13"/>
      <path d="M-46 0H46" stroke="#adb5b2" stroke-width="17"/>
      <path d="M-49 0H49" stroke="#fffdf4" stroke-width="14"/>
      <path d="M-49 0H49" stroke="#f6e4bd" stroke-width="6"/>
      <path d="M-30 -10V10M30 -10V10" stroke="#899e9f" stroke-width="4"/>
      <path d="M-30 -7V7M30 -7V7" stroke="#fffdf4" stroke-width="5"/>
    </g>`)
  }
  // Marina pontoons and boats viewed directly from above.
  for(const [x,y,d] of [[391,185,1],[391,214,1],[473,317,-1],[473,349,-1],[391,494,1]]) {
    parts.push(`<g transform="translate(${x} ${y}) scale(${d} 1)">
      <path d="M-2 0h23M2-13V13" fill="none" stroke="#d8bc9b" stroke-width="4"/>`)
    for(let n=0;n<6;n++) if(random()>.2) {
      const X=7+(n%3)*5, Y=n<3?-6:6
      rect(X,Y-4,3,8,'#fffef8')
      rect(X,Y-2,3,4,pick(['#b8baca','#ec9d72','#adc3c6']))
    }
    flush()
    parts.push('</g>')
  }
  for(const [x,y,angle] of [[428,56,-8],[447,239,179],[427,410,188],[442,529,9]]) {
    parts.push(`<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M-4 6L-9 20M4 6L9 20" stroke="#d4f1fa" stroke-width="1.5"/>
      <path d="M-4 11V-3Q-4-9 0-13Q4-9 4-3V11Z" fill="#fffefa" stroke="#68adc4" stroke-width="1"/>
      <path d="M-2 6V-5H2V6Z" fill="#b5c8c7"/><path d="M-2 3H2" stroke="#d4845c" stroke-width="3"/>
    </g>`)
  }
  // Cartographic labels use halos, keeping the (editable) linework legible.
  function label(x,y,name,size,spacing,fill,outline,angle=0) {
    parts.push(`<text class="${size < 10 ? 'street' : 'district'}" transform="translate(${x} ${y}) rotate(${angle})"
      text-anchor="middle" style="font:800 ${size}px Manrope;letter-spacing:${spacing}px"
      fill="${fill}" paint-order="stroke" stroke="${outline}" stroke-width="3" stroke-linejoin="round">${name}</text>`)
  }
  for(const [x,y,name] of [[184,55,'VILA ALTA'],[208,148,'JARDINS'],[103,279,'CENTRO'],
    [298,412,'BELA VISTA'],[650,67,'SÃO BENTO'],[646,420,'INDUSTRIAL'],[547,516,'VILA SUL'],
    [-97,350,'SANTA CRUZ'],[954,372,'BOA VISTA']]) label(x,y,name,12,2,'#616973','#fffdf7')
  for(const [x,y,name,angle] of [[175,339,'Rua do Mercado'],[169,506,'R. da Estação'],
    [336,66,'R. das Flores',-90],[778,291,'Av. Central'],[768,223,'R. dos Álamos',-90],
    [576,222,'Av. das Docas',-90],[652,506,'Rua São João']]) {
    label(x,y,name,8.5,.25,'#777970',paper,angle)
  }
  label(441,366,'CANAL DO SUL',10.5,1.8,'#27698c','#92d1e9',-90)
  label(47,393,'Pq. do Lago',9,.4,'#40835e','#dff1d5')
  label(684,236,'Estádio Municipal',9,.4,'#40835e','#dff1d5')
  layer.innerHTML = parts.join('')
}
