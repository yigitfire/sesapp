// Ekran paylaşımı. Sadece görüntü gider: bilgisayarın sesi paylaşılmaz, mikrofon ve
// kulaklık yoluna hiç dokunulmaz (ducking / mono'ya düşme olmasın).
//
// Sunucu olmadığı için paylaşan, görüntüyü izleyen her kişiye ayrı ayrı yollar. Bu yüzden
// görüntü sadece "İzle"ye basanlara gider: kimse izlemiyorken internet harcanmaz ve bu
// özelliği bilmeyen eski sürümlere hiç görüntü gitmez.
//
//  - "ekran" durumu: kim paylaşıyor, hangi kalitede (sonradan girenlere de iletilir).
//  - "ekranIste" mesajı: izleyen -> paylaşan, {a: 1} gönder, {a: 0} bırak.

// Kaliteye göre en büyük boyut ve kişi başına en yüksek veri hızı (bit/sn).
const KALITELER = {
  720: {ad: '720p', w: 1280, h: 720, bit: 3e6},
  1080: {ad: '1080p', w: 1920, h: 1080, bit: 6e6},
  2160: {ad: '4K', w: 3840, h: 2160, bit: 16e6},
}
const KARE = 30
const $ = id => document.getElementById(id)
const MAC = /Mac/.test(navigator.platform)

// Gönderirken tercih edilen sıkıştırma türü. Windows'ta ekran kartının yapabildiği H264 (oyun
// oynarken işlemciyi yormaz). Mac'te VP9: ölçümde H264 görüntüyü uzun süre 480x270'e düşürüyordu,
// VP9 hemen tam boyuta çıkıyor. Karşı taraf bilmiyorsa listedeki sonrakine düşülür.
const KODEK_SIRASI = MAC ? ['video/vp9', 'video/h264', 'video/vp8'] : ['video/h264', 'video/vp9', 'video/vp8']

// Görüntü normalde çok düşük hızdan (300 kbps, bulanık) başlayıp yavaş yavaş açılır. Karşıdan
// gelen bağlantı ayarındaki görüntü satırlarına başlangıç hızı eklenir; ses satırına dokunulmaz.
const BASLANGIC_KBPS = 3000
function baslangicHizi(sdp) {
  for (const [satir, no] of sdp.matchAll(/a=rtpmap:(\d+) (?:H264|VP9|VP8)\/90000/gi)) {
    const ayar = new RegExp(`a=fmtp:${no} [^\\r\\n]*`), ek = 'x-google-start-bitrate=' + BASLANGIC_KBPS
    sdp = ayar.test(sdp) ? sdp.replace(ayar, x => x + ';' + ek) : sdp.replace(satir, `${satir}\r\na=fmtp:${no} ${ek}`)
  }
  return sdp
}
{
  const uzak = RTCPeerConnection.prototype.setRemoteDescription
  RTCPeerConnection.prototype.setRemoteDescription = function (aciklama, ...geri) {
    if (/m=video/.test(aciklama?.sdp || '')) aciklama = {type: aciklama.type, sdp: baslangicHizi(aciklama.sdp)}
    return uzak.call(this, aciklama, ...geri)
  }
}

export function ekranKur({room, benimId, isimAl, sesKaydi, kisiEl, benEl}) {
  const paylasanlar = new Map()       // userId -> kalite (başkaları ve ben)
  const izleyiciler = new Map()       // peerId -> userId: benim ekranımı izleyenler
  const kapatilanBildirim = new Set() // "paylaşıyor" şeridini kapattıklarım
  const baglanma = new Map()          // peerId -> bağlandığı an
  const bekleyen = new Map()          // peerId -> görüntüyü biraz sonra yollayacak zamanlayıcı
  let akis = null, kalite = 0, aciliyor = false
  let izlenen = null                  // {userId, peerId, stream, istek}: şu an izlediğim

  const durum = room.makeUserState('ekran', {k: 0})
  const istek = room.makeAction('ekranIste')
  durum.set({k: 0}).catch(() => {})

  const baglantilar = userId => Object.entries(room.getPeers())
    .filter(([, b]) => b?.userId === userId && !['failed', 'closed'].includes(b?.connection?.connectionState)).map(([p]) => p)

  // ---- Paylaşan taraf ----
  // Görüntü izi bağlantıya eklenirken (anlaşma başlamadan) sıkıştırma türü seçilir.
  // Trystero izi kendisi eklediği için tarayıcının fonksiyonu sarılır; sese dokunulmaz.
  const izEkle = RTCPeerConnection.prototype.addTrack
  RTCPeerConnection.prototype.addTrack = function (iz, ...a) {
    const gonderici = izEkle.call(this, iz, ...a)
    if (iz.kind === 'video') {
      try {
        const hepsi = RTCRtpSender.getCapabilities('video').codecs
        const sira = c => { const i = KODEK_SIRASI.indexOf(c.mimeType.toLowerCase()); return i < 0 ? 9 : i }
        this.getTransceivers().find(t => t.sender === gonderici)
          ?.setCodecPreferences([...hepsi].sort((x, y) => sira(x) - sira(y)))
      } catch (e) { sesKaydi('ekran: sıkıştırma türü seçilemedi:', e?.message || e) }
    }
    return gonderici
  }

  // Seçilen kaliteyi bir izleyiciye giden görüntüye uygular: boyut (yakalanan ekran daha
  // büyükse küçültülür) ve en yüksek veri hızı. Ses her zaman öncelikli kalır.
  async function kaliteUygula(peerId) {
    const iz = akis?.getVideoTracks()[0]
    const gonderici = iz && room.getPeers()[peerId]?.connection?.getSenders().find(s => s.track === iz)
    if (!gonderici) return false
    const {w, h, bit} = KALITELER[kalite], {width, height} = iz.getSettings()
    const p = gonderici.getParameters()
    if (!p.encodings?.length) return false
    Object.assign(p.encodings[0], {
      maxBitrate: bit, maxFramerate: KARE, priority: 'low',
      scaleResolutionDownBy: Math.max(1, Math.sqrt((width || w) * (height || h) / (w * h))),
    })
    try { await gonderici.setParameters(p); return true }
    catch (e) { sesKaydi('ekran: kalite uygulanamadı:', e?.message || e); return false }
  }
  // Bağlantı yeni kurulurken ayar henüz tutmayabilir; tutana kadar birkaç kez denenir.
  async function kaliteyiKur(peerId) {
    for (const ms of [0, 300, 1000, 2500]) {
      await new Promise(r => setTimeout(r, ms))
      if (!izleyiciler.has(peerId)) return
      if (await kaliteUygula(peerId)) return
    }
  }
  const kisitlar = k => ({
    width: {ideal: KALITELER[k].w}, height: {ideal: KALITELER[k].h}, frameRate: {ideal: KARE, max: KARE},
  })

  async function kaliteSec(k) {
    if (aciliyor) return
    $('ekranHata').textContent = ''
    if (akis) {
      if (k === kalite) return
      kalite = k
      await akis.getVideoTracks()[0].applyConstraints(kisitlar(k)).catch(() => {})
      for (const p of izleyiciler.keys()) kaliteUygula(p)
      paylasanlar.set(benimId, k)
      durum.set({k}).catch(() => {})
      return ciz()
    }
    aciliyor = true
    try {
      const yeni = await navigator.mediaDevices.getDisplayMedia({video: kisitlar(k), audio: false})
      if (!benSesteMiyim()) { yeni.getTracks().forEach(t => t.stop()); return }
      akis = yeni
    } catch (e) {
      // Kullanıcı seçim penceresinde vazgeçtiyse hata gösterilmez.
      sesKaydi('ekran: paylaşım açılamadı:', e?.name, e?.message)
      if (!['NotAllowedError', 'AbortError'].includes(e?.name)) $('ekranHata').textContent = 'Ekran paylaşılamadı: ' + (e?.message || e)
      else if (MAC) $('ekranHata').textContent = 'Paylaşım başlamadı. İzin verdiysen ve yine de olmuyorsa: Sistem Ayarları > Gizlilik ve Güvenlik > Ekran Kaydı\'ndan Monke\'yi aç.'
      return
    } finally { aciliyor = false }
    kalite = k
    const iz = akis.getVideoTracks()[0]
    // Hareketli görüntü (oyun) akıcı kalsın; internet yetmezse kare değil önce netlik düşer.
    try { iz.contentHint = 'motion' } catch {}
    iz.addEventListener('ended', durdur)   // sistemin kendi "paylaşımı durdur" düğmesi
    const a = iz.getSettings()
    sesKaydi('ekran: paylaşım başladı', KALITELER[k].ad, a.width + 'x' + a.height, a.frameRate + ' fps', a.displaySurface || '')
    paylasanlar.set(benimId, k)
    durum.set({k}).catch(() => {})
    menuKapat()
    ciz()
  }

  let benSesteMiyim = () => true, menuKapat = () => {}

  function durdur() {
    if (!akis) return
    const eski = akis
    akis = null
    kalite = 0
    for (const p of izleyiciler.keys()) { try { room.removeStream(eski, {target: p}) } catch {} }
    izleyiciler.clear()
    eski.getTracks().forEach(t => t.stop())
    paylasanlar.delete(benimId)
    durum.set({k: 0}).catch(() => {})
    if (izlenen?.userId === benimId) birak()
    sesKaydi('ekran: paylaşım durdu')
    ciz()
  }

  istek.onMessage((v, {peerId, userId}) => {
    const vardi = izleyiciler.has(peerId)
    if (vardi && akis) { try { room.removeStream(akis, {target: peerId}) } catch {} }
    izleyiciler.delete(peerId)
    clearTimeout(bekleyen.get(peerId))
    if (v?.a && akis) {
      izleyiciler.set(peerId, userId)
      const gonder = () => {
        if (!akis || !izleyiciler.has(peerId)) return
        room.addStream(akis, {target: peerId}).catch(e => sesKaydi('ekran: gönderilemedi:', e?.message || e))
        kaliteyiKur(peerId)
      }
      // Yeni bağlanan kişiye önce ses gider: görüntü aynı anda eklenirse ses birkaç saniye geç
      // gelebiliyor. Yeniden istemede de önce sökülür, anlaşma bitince tekrar takılır.
      const bekle = Math.max(vardi ? 500 : 0, 4000 - (Date.now() - (baglanma.get(peerId) || 0)))
      if (bekle > 0) bekleyen.set(peerId, setTimeout(gonder, bekle)); else gonder()
    }
    ciz()
  })

  // ---- İzleyen taraf ----
  function izle(userId) {
    if (izlenen?.userId === userId) return
    if (izlenen) birak(true)
    izlenen = {userId, peerId: null, stream: null, istek: 0}
    if (userId === benimId) goster(akis)
    else iste()
    ciz()
  }
  function iste() {
    const p = baglantilar(izlenen.userId).at(-1)
    if (!p) return
    izlenen.peerId = p
    izlenen.istek = Date.now()
    izlenen.bozuk = 0
    istek.send({a: 1}, {target: p}).catch(() => {})
  }
  function birak(gecis) {
    if (!izlenen) return
    if (izlenen.peerId) istek.send({a: 0}, {target: izlenen.peerId}).catch(() => {})
    izlenen = null
    $('ekranVideo').srcObject = null
    if (!gecis) { tamEkrandanCik(); ciz() }
  }
  function goster(stream) {
    izlenen.stream = stream
    const v = $('ekranVideo')
    v.srcObject = stream
    v.play().catch(() => {})
    bilgiYaz()
  }
  // Gelen akış görüntüyse buraya aittir (true döner); ses akışlarına karışmaz.
  function akisGeldi(stream, {userId, peerId}) {
    if (!stream.getVideoTracks().length) return false
    if (izlenen?.userId === userId && izlenen.peerId === peerId) goster(stream)
    else istek.send({a: 0}, {target: peerId}).catch(() => {})   // artık izlemiyorum
    return true
  }

  // Bekçi: görüntü gelmediyse ya da koptuysa (bağlantı yenilendi) yeniden ister.
  let sonSayac = null
  async function bilgiYaz() {
    if (!izlenen) return
    const v = $('ekranVideo'), iz = izlenen.stream?.getVideoTracks()[0]
    let fps = ''
    if (izlenen.peerId && iz) {
      const alici = room.getPeers()[izlenen.peerId]?.connection?.getReceivers().find(r => r.track === iz)
      try {
        for (const r of (await alici.getStats()).values()) if (r.type === 'inbound-rtp') {
          const simdi = {iz, t: r.timestamp, k: r.framesDecoded || 0}
          if (sonSayac?.iz === iz && simdi.t > sonSayac.t) fps = Math.round((simdi.k - sonSayac.k) * 1000 / (simdi.t - sonSayac.t)) + ' fps'
          sonSayac = simdi
        }
      } catch {}
    }
    $('ekranBilgi').textContent = v.videoWidth ? `${v.videoWidth}×${v.videoHeight}` + (fps && ' · ' + fps) : 'Bağlanıyor…'
  }
  $('ekranVideo').addEventListener('resize', bilgiYaz)
  // Mac, pencere tam ekrana geçerken ya da arkadayken videoyu duraklatıyor: görüntü donuk kalmasın.
  const oynat = () => { const v = $('ekranVideo'); if (izlenen?.stream && v.paused && !document.hidden) v.play().catch(() => {}) }
  $('ekranVideo').addEventListener('pause', () => setTimeout(oynat, 100))
  document.addEventListener('visibilitychange', oynat)
  setInterval(() => {
    oynat()
    if (!izlenen || izlenen.userId === benimId) return
    const iz = izlenen.stream?.getVideoTracks()[0]
    const canli = iz && iz.readyState === 'live' && !iz.muted && baglantilar(izlenen.userId).includes(izlenen.peerId)
    izlenen.bozuk = canli ? 0 : (izlenen.bozuk || 0) + 1
    if (izlenen.bozuk >= 3 && Date.now() - izlenen.istek > 12000) {
      sesKaydi('ekran: görüntü gelmiyor -> yeniden isteniyor')
      iste()
    }
    bilgiYaz()
  }, 2000)

  // Paylaşırken yarım dakikada bir ses.log'a: izleyicilere giden gerçek boyut, kare ve hız.
  setInterval(async () => {
    const iz = akis?.getVideoTracks()[0]
    if (!iz) return
    for (const [p, u] of izleyiciler) {
      const g = room.getPeers()[p]?.connection?.getSenders().find(s => s.track === iz)
      try {
        const s = await g.getStats(), kodek = {}
        s.forEach(r => { if (r.type === 'codec') kodek[r.id] = r.mimeType })
        s.forEach(r => {
          if (r.type === 'outbound-rtp') sesKaydi('ekran ->', isimAl(u), `${r.frameWidth}x${r.frameHeight} ${Math.round(r.framesPerSecond || 0)} fps`,
            kodek[r.codecId] || '', r.encoderImplementation || '', 'kısıt:', r.qualityLimitationReason || '?')
        })
      } catch {}
    }
  }, 30e3)

  // ---- Arayüz ----
  const dugme = (metin, tikla, sinif) => {
    const b = Object.assign(document.createElement('button'), {textContent: metin, onclick: tikla})
    if (sinif) b.className = sinif
    return b
  }
  const canliRozet = userId => {
    const b = dugme('CANLI', () => izle(userId), 'canli')
    b.title = userId === benimId ? 'Paylaştığın ekranı gör' : 'Ekranını izle'
    return b
  }
  function ciz() {
    // Soldaki listede paylaşanın yanında kırmızı "CANLI".
    for (const el of document.querySelectorAll('#kisiler .canli')) el.remove()
    for (const u of paylasanlar.keys()) (u === benimId ? benEl : kisiEl(u))?.querySelector('.ust .ad')?.after(canliRozet(u))
    // Sohbetin üstünde "X ekranını paylaşıyor · İzle" şeridi.
    $('ekranSeritler').replaceChildren(...[...paylasanlar.keys()]
      .filter(u => u !== benimId && u !== izlenen?.userId && !kapatilanBildirim.has(u)).map(u => {
        const d = document.createElement('div')
        d.className = 'ekranSerit'
        const x = dugme('✕', () => { kapatilanBildirim.add(u); ciz() }, 'kapat')
        x.title = 'Kapat'
        d.append(Object.assign(document.createElement('span'), {textContent: isimAl(u) + ' ekranını paylaşıyor'}), dugme('İzle', () => izle(u), 'izle'), x)
        return d
      }))
    // Menü: kalite listesi, paylaşırken izleyenler ve durdur düğmesi.
    $('ekranAc').classList.toggle('paylasiyor', !!akis)
    $('ekranAc').title = akis ? 'Ekranını paylaşıyorsun' : 'Ekranını paylaş'
    $('ekranKaliteler').replaceChildren(...Object.entries(KALITELER).map(([k, v]) => {
      const b = dugme(v.ad, () => kaliteSec(Number(k)))
      b.classList.toggle('secili', kalite === Number(k))
      return b
    }))
    const kimler = [...new Set(izleyiciler.values())].map(isimAl)
    $('ekranNot').textContent = akis ? (kimler.length ? 'İzleyenler: ' + kimler.join(', ') : 'Şu an izleyen yok')
      : 'Kaliteyi seç, sonra ekranını ya da pencereni seç. Bilgisayarının sesi gitmez.'
    $('ekranDurdur').hidden = !akis
    // İzleme alanı.
    $('ekranPanel').classList.toggle('acik', !!izlenen)
    if (izlenen) $('ekranKim').textContent = izlenen.userId === benimId ? 'Senin ekranın' : isimAl(izlenen.userId)
  }

  // Tam ekran: görüntü pencerenin tamamını kaplar, masaüstünde pencere de tam ekran olur
  // (Windows ve Mac'te aynı yol). Web'de tarayıcının tam ekranı istenir; vermezse sekmeyi kaplar.
  const pencere = window.__TAURI__?.window?.getCurrentWindow?.()
  let pencereBizden = false   // tam ekranı biz mi açtık (zaten tam ekransa çıkarken dokunulmaz)
  const tamMi = () => document.fullscreenElement || document.webkitFullscreenElement
  const tamHata = e => sesKaydi('ekran: tam ekran olmadı:', e?.message || e)
  async function tamEkrandanCik() {
    if (!$('ekranPanel').classList.contains('dolu')) return
    $('ekranPanel').classList.remove('dolu')
    if (pencereBizden) { pencereBizden = false; await pencere.setFullscreen(false).catch(tamHata) }
    else if (tamMi()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)
  }
  async function tamEkran() {
    const p = $('ekranPanel')
    if (p.classList.contains('dolu')) return tamEkrandanCik()
    p.classList.add('dolu')
    try {
      if (!pencere) await (p.requestFullscreen || p.webkitRequestFullscreen).call(p)
      else if (!await pencere.isFullscreen()) { pencereBizden = true; await pencere.setFullscreen(true) }
    } catch (e) { tamHata(e) }
  }
  for (const olay of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(olay, () => { if (!tamMi()) tamEkrandanCik() })
  $('ekranTam').onclick = tamEkran
  $('ekranVideo').ondblclick = tamEkran
  $('ekranKapat').onclick = () => birak()
  $('ekranDurdur').onclick = () => { durdur(); menuKapat() }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') tamEkrandanCik() })
  if (!navigator.mediaDevices?.getDisplayMedia) $('ekranAc').hidden = true

  durum.onChange((data, {userId, self, removed}) => {
    if (self || userId === benimId) return
    const k = removed ? 0 : Number(data?.k) || 0
    if (KALITELER[k]) paylasanlar.set(userId, k)
    else {
      paylasanlar.delete(userId)
      kapatilanBildirim.delete(userId)
      if (izlenen?.userId === userId) { izlenen.peerId = null; birak() }
    }
    ciz()
  })
  ciz()

  return {
    akisGeldi, durdur, ciz,
    bagla(o) { benSesteMiyim = o.sesteMiyim; menuKapat = o.menuKapat },
    baglandi(peerId) { baglanma.set(peerId, Date.now()) },
    baglantiKapandi(peerId) { baglanma.delete(peerId); clearTimeout(bekleyen.get(peerId)); bekleyen.delete(peerId); if (izleyiciler.delete(peerId)) ciz() },
    kisiGitti(userId) {
      paylasanlar.delete(userId)
      if (izlenen?.userId === userId) { izlenen.peerId = null; birak() }
      ciz()
    },
  }
}
