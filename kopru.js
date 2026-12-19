// kopru.js — Web köprüsü (Ultra). Bu bilgisayardaki LAN dünyasını web panelindeki bota taşır.
// Web panelinden "Köprü kodu al" ile alınan kod buraya girilir. Köprü sunucuya bağlanır;
// web'deki bot oyuna girmek istedikçe sunucu yeni bir bağlantı ister, köprü de LAN dünyasına bağlanıp
// iki ucu birbirine aktarır. Ek paket gerekmez (Node 22'deki hazır WebSocket kullanılır).

const net = require('net')
const lan = require('./lan')

const ADRES = process.env.MCBOT_KOPRU_ADRES || 'wss://mcbot-sunucu.onrender.com'

let kod = null
let hedefPort = 0 // seçilen LAN dünyasının portu
let acik = false
let ws = null
let yazi = 'Kapalı'
let dunyaAdi = ''
let deneme = 0
let zaman = null
const veriler = new Set() // açık veri bağlantıları

// Seçilen dünyayı bul (LAN listesinde yoksa aynı bilgisayarda varsay)
function hedef() {
  const l = lan.liste()
  const d = l.find((x) => x.port === hedefPort) || (!hedefPort && l[0])
  if (d) return d
  return hedefPort ? { host: '127.0.0.1', port: hedefPort, ad: dunyaAdi || 'LAN dünyası' } : null
}

function bagla(k, port) {
  if (typeof WebSocket === 'undefined') return 'Bu MCBot sürümünde köprü çalışmıyor (Node 22 gerekli). MCBot\'u güncelle.'
  k = String(k || '').trim().toUpperCase()
  if (!/^[0-9A-F]{16}$/.test(k)) return 'Kod 16 karakter olmalı (web panelinden "Köprü kodu al").'
  kes()
  lan.dinle()
  kod = k
  hedefPort = Number(port) || 0
  const d = hedef()
  dunyaAdi = d ? d.ad : ''
  acik = true
  deneme = 0
  ac()
  return null
}

function ac() {
  if (!acik) return
  yazi = deneme ? 'Yeniden bağlanıyor…' : 'Bağlanıyor…'
  let acildi = false
  try {
    ws = new WebSocket(`${ADRES}/kopru/kontrol?kod=${kod}`)
  } catch (e) {
    yazi = 'Hata: ' + e.message
    return tekrar()
  }
  const bu = ws
  bu.onopen = () => {
    acildi = true
    deneme = 0
    yazi = 'Bağlı'
    const d = hedef()
    if (d) dunyaAdi = d.ad
    bu.send(JSON.stringify({ tur: 'hazir', dunya: dunyaAdi }))
    console.log('Web köprüsü bağlandı.')
  }
  bu.onmessage = (e) => {
    let m = null
    try { m = JSON.parse(String(e.data)) } catch (x) { return }
    if (m && m.tur === 'ac' && /^[0-9a-f]{12}$/.test(String(m.id))) veriAc(m.id)
  }
  bu.onclose = () => {
    if (ws !== bu) return
    ws = null
    if (!acildi) deneme++
    tekrar()
  }
  bu.onerror = () => { /* onclose ardından gelir */ }
}

function tekrar() {
  if (!acik) return
  // Sunucu uyuyorsa ilk denemeler başarısız olabilir; 3 denemeden sonra uyar ama denemeye devam et
  if (deneme >= 3) yazi = 'Bağlanamıyor (kod yanlış ya da sunucu kapalı). Tekrar deneniyor…'
  clearTimeout(zaman)
  zaman = setTimeout(ac, Math.min(30000, 5000 * Math.max(1, deneme)))
}

// Web'deki bot için bir oyun bağlantısı: WebSocket <-> LAN dünyası
function veriAc(id) {
  const d = hedef()
  if (!d) { yazi = 'Bağlı, ama açık LAN dünyası yok (oyunda "LAN\'a Aç" de).'; return }
  const tcp = net.connect(d.port, d.host)
  const w = new WebSocket(`${ADRES}/kopru/veri?kod=${kod}&id=${id}`)
  w.binaryType = 'arraybuffer'
  const bekleyen = []
  const v = { tcp, w }
  veriler.add(v)
  let bitti = false
  const kapat = () => {
    if (bitti) return
    bitti = true
    veriler.delete(v)
    try { w.close() } catch (e) { /* önemsiz */ }
    tcp.destroy()
  }
  tcp.on('data', (b) => { if (w.readyState === 1) w.send(b); else bekleyen.push(b) })
  tcp.on('error', (e) => { console.log('Köprü: LAN dünyasına bağlanılamadı:', e.message); kapat() })
  tcp.on('close', kapat)
  w.onopen = () => { for (const b of bekleyen.splice(0)) w.send(b) }
  w.onmessage = (e) => { if (!tcp.destroyed) tcp.write(Buffer.from(e.data)) }
  w.onclose = kapat
  w.onerror = kapat
}

function kes() {
  acik = false
  clearTimeout(zaman)
  if (ws) { const eski = ws; ws = null; try { eski.close() } catch (e) { /* önemsiz */ } }
  for (const v of [...veriler]) { try { v.w.close() } catch (e) { /* önemsiz */ } v.tcp.destroy() }
  veriler.clear()
  yazi = 'Kapalı'
}

function durum() {
  return { acik, yazi, dunya: dunyaAdi, port: hedefPort, baglanti: veriler.size, kod: kod ? kod.slice(0, 4) + '…' : '' }
}

module.exports = { bagla, kes, durum }
