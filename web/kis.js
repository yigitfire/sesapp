// Kış teması: yavaş yağan kar, karlı tepeler, birikmiş kar ve bereli logo (görünüm kis.css'te).
// Oyun oynarken yük olmasın diye: saniyede 30 kare, az sayıda tane; pencere gizliyse ya da
// yarım dakikadır arkadaysa kar tamamen durur, geri dönünce yeniden başlar.
const NS = 'http://www.w3.org/2000/svg'
const svg = (ad, ozellik = {}) => {
  const e = document.createElementNS(NS, ad)
  for (const [k, v] of Object.entries(ozellik)) e.setAttribute(k, v)
  return e
}
// Her açılışta aynı şekil çıksın diye sabit tohumlu rastgele sayı.
const rastgele = tohum => () => (tohum = (tohum * 16807) % 2147483647) / 2147483647

// ---- Manzara ----
const sahne = Object.assign(document.createElement('div'), {id: 'kisSahne'})
{
  const s = svg('svg', {viewBox: '0 0 1200 200', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true'})
  const cam = (x, y, b) => {   // üç katlı çam
    let d = ''
    for (const [ust, en] of [[1, .26], [.74, .36], [.46, .46]]) d += `M${x} ${y - b * ust}L${x + b * en * .8} ${y - b * (ust - .42)}H${x - b * en * .8}Z`
    return d + `M${x - b * .05} ${y - b * .08}h${b * .1}v${b * .14}h${-b * .1}Z`
  }
  const uc = (x, y, b) => {   // öndeki çamların tepesindeki kar
    const w = b * .105, a = y - b * .77
    return `M${x} ${y - b}L${x + w} ${a}Q${x + w * .5} ${a - b * .03} ${x + w * .2} ${a + b * .035}Q${x - w * .2} ${a - b * .02} ${x - w * .5} ${a + b * .02}T${x - w} ${a}Z`
  }
  const r = rastgele(7)
  let karUclari = ''
  const orman = (yer, taban, enAz, enCok, karli) => yer.map(x => {
    const b = enAz + r() * (enCok - enAz)
    if (karli) karUclari += uc(x, taban(x), b)
    return cam(x, taban(x), b)
  }).join('')
  const kat = (sinif, tepe, agac) => s.append(svg('path', {class: sinif, d: tepe + agac}))
  kat('t1', 'M0 200V96Q150 40 320 88T640 70T960 84T1200 58V200Z', '')
  kat('t2', 'M0 200V138Q190 88 400 128T800 116T1200 132V200Z',
    orman([60, 96, 128, 300, 338, 560, 600, 632, 846, 884, 1010, 1046, 1084, 1150], x => 134 - 12 * Math.sin(x / 130), 34, 58))
  kat('t3', 'M0 200V172Q240 138 520 166T1200 160V200Z',
    orman([24, 70, 196, 244, 470, 742, 790, 940, 1120, 1172], () => 172, 46, 80, true))
  kat('t4', karUclari, '')
  sahne.append(s)
}
const tuval = document.createElement('canvas')
sahne.append(tuval)
document.body.prepend(sahne)

// ---- Yağan kar ----
const cizim = tuval.getContext('2d')
const hareketAz = matchMedia('(prefers-reduced-motion: reduce)')
let en = 0, boy = 0, taneler = [], tane, sonKare = 0, istek = 0, arkaZamani = 0
function taneHazirla() {   // yumuşak kenarlı tek tane; her karede bu kopyalanır
  // --kisKar kısa ya da uzun # renk olmalı (#fff, #8fb0d3).
  const renk = getComputedStyle(document.documentElement).getPropertyValue('--kisKar').trim() || '#fff'
  tane = Object.assign(document.createElement('canvas'), {width: 32, height: 32})
  const c = tane.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16)
  g.addColorStop(0, renk); g.addColorStop(.3, renk); g.addColorStop(1, renk + (renk.length < 6 ? '0' : '00'))   // aynı renk, tam saydam
  c.fillStyle = g
  c.fillRect(0, 0, 32, 32)
}
function yeniTane(y) {
  const derin = Math.random() ** 1.6   // 0 uzak (küçük, yavaş, soluk) - 1 yakın
  return {x: Math.random() * en, y, r: 1.6 + derin * 3.6, hiz: 13 + derin * 25, saydam: .3 + derin * .5,
    sal: 6 + Math.random() * 14, faz: Math.random() * 6.3, tempo: .3 + Math.random() * .5}
}
function boyutla() {
  const o = Math.min(devicePixelRatio || 1, 1.5)
  en = innerWidth; boy = innerHeight
  tuval.width = Math.round(en * o); tuval.height = Math.round(boy * o)
  cizim.setTransform(o, 0, 0, o, 0, 0)
  const sayi = Math.round(Math.min(120, Math.max(35, en * boy / 7500)))
  taneler = taneler.slice(0, sayi).filter(t => t.x < en + 20 && t.y < boy + 10)
  while (taneler.length < sayi) taneler.push(yeniTane(Math.random() * boy))
}
function kare(t) {
  istek = requestAnimationFrame(kare)
  if (t - sonKare < 31) return
  const sn = Math.min(.1, (t - sonKare) / 1000)
  sonKare = t
  const ruzgar = Math.sin(t / 9000) * 7
  cizim.clearRect(0, 0, en, boy)
  for (const k of taneler) {
    k.y += k.hiz * sn
    k.x += ruzgar * sn * k.r / 3
    if (k.y > boy + 6) Object.assign(k, yeniTane(-6))
    if (k.x < -20) k.x += en + 40; else if (k.x > en + 20) k.x -= en + 40
    cizim.globalAlpha = k.saydam
    cizim.drawImage(tane, k.x + Math.sin(t / 1000 * k.tempo + k.faz) * k.sal - k.r, k.y - k.r, k.r * 2, k.r * 2)
  }
}
function karDurumu() {
  const yagsin = !document.hidden && !hareketAz.matches && !(arkaZamani && Date.now() - arkaZamani > 30e3)
  sahne.classList.toggle('durdu', !yagsin)
  if (yagsin && !istek) { sonKare = performance.now(); istek = requestAnimationFrame(kare) }
  else if (!yagsin && istek) { cancelAnimationFrame(istek); istek = 0 }
}
addEventListener('resize', boyutla)
addEventListener('focus', () => { arkaZamani = 0; karDurumu() })
// Pencere arkaya geçince (ya da arkada açılınca) süre başlar; üstünde fare gezinirse kar geri gelir.
const arkada = () => { arkaZamani = Date.now(); karDurumu(); setTimeout(karDurumu, 30.5e3) }
addEventListener('blur', arkada)
addEventListener('pointermove', () => { if (!istek && arkaZamani) arkada() })
document.addEventListener('visibilitychange', karDurumu)
hareketAz.addEventListener?.('change', karDurumu)
new MutationObserver(taneHazirla).observe(document.documentElement, {attributes: true, attributeFilter: ['data-tema']})
taneHazirla()
boyutla()
if (document.hasFocus()) karDurumu(); else arkada()

// ---- Birikmiş kar: kutunun üst kenarına oturan, genişliğe göre çizilen örtü ----
function ortu(kutu, tohum, kenar) {
  if (!kutu) return
  const s = svg('svg', {class: 'kisOrtu', 'aria-hidden': 'true'}), golge = svg('path', {class: 'golge'}), kar = svg('path', {class: 'kar'})
  s.append(golge, kar)
  kutu.append(s)
  const ciz = () => {
    const w = kutu.clientWidth
    if (!w) return
    const r = rastgele(tohum), bas = kenar, son = w - kenar, taban = 14
    // Üst kenar: geniş, yumuşak tümsekler. Alt kenar: çoğu düz, arada bir sarkan kar.
    const n = Math.max(2, Math.round((son - bas) / 78)), adim = (son - bas) / n
    const y = i => i === 0 || i === n ? taban : 8 + r() * 2
    let ust = `M${bas} ${taban}`, sag
    for (let i = 0; i < n; i++) {
      const x = bas + i * adim, tepe = 1 + r() * 5
      sag = y(i + 1)
      ust += `C${x + adim * (i ? .3 : .04)} ${tepe} ${x + adim * (i < n - 1 ? .7 : .96)} ${tepe} ${x + adim} ${sag}`
    }
    let alt = '', x = son
    while (x > bas) {
      const a = Math.min(x - bas, 26 + r() * 34), sark = r() > .6 ? 7 + r() * 6 : 2 + r() * 2
      alt += `C${x - a * .3} ${taban + sark} ${x - a * .7} ${taban + sark} ${x - a} ${taban}`
      x -= a
    }
    kar.setAttribute('d', ust + alt + 'Z')
    golge.setAttribute('d', `M${bas} ${taban}H${son}` + alt + 'Z')
    golge.setAttribute('transform', 'translate(0 1.6)')
  }
  new ResizeObserver(ciz).observe(kutu)
  ciz()
}
const $ = id => document.getElementById(id)
ortu($('yaz'), 11, 5)
ortu($('ben'), 23, 0)

for (const i of document.querySelectorAll('#logo img, #sunucuBaslik img, #ustCubuk img')) i.src = 'logo-kis.svg'
