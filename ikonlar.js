// ikonlar.js — paneldeki envanterde eşyaların resimleri.
// Resimler MCBot'un içinde gelmez (Mojang'ın dosyaları, dağıtılamaz). İlk gerektiğinde:
//   1) bilgisayarda Minecraft kuruluysa .minecraft\versions\<sürüm>\<sürüm>.jar içinden,
//   2) yoksa Mojang'ın resmi sunucusundan o sürümün oyun dosyası indirilip (launcher'lar gibi)
// sadece eşya/blok resimleri ve modelleri çıkarılır, MCBot veri klasöründe "ikonlar" altında saklanır.
// Sonraki açılışlarda internet gerekmez. Panel her eşya için çizim tarifini (/api/ikonlar) ve
// resimleri (/api/doku) buradan alır, eşyayı tarayıcıda çizer (blokları küp olarak).

const fs = require('fs')
const os = require('os')
const path = require('path')
const https = require('https')
const zlib = require('zlib')
const crypto = require('crypto')
const ayarlar = require('./ayarlar')

const KOK = path.join(ayarlar.KLASOR, 'ikonlar')
const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const durumlar = {} // sürüm -> { durum: 'iniyor' | 'hata', hata, zaman }
const onbellek = {} // sürüm -> Map(ad -> tarif)

const surumTemiz = (s) => String(s || '').replace(/[^0-9A-Za-z._-]/g, '')
const klasor = (s) => path.join(KOK, surumTemiz(s))
// Çıkarılan dosya türleri değişirse bu sayı artar, eski önbellek yeniden hazırlanır
const CIKARMA = '2'
const hazirMi = (s) => { try { return fs.readFileSync(path.join(klasor(s), 'TAMAM'), 'utf8').split('\n')[0] === CIKARMA } catch (e) { return false } }

// ------------------------------------------------------------------ indirme
function indir(adres, sinir = 300 * 1024 * 1024, yonlendirme = 0) {
  return new Promise((coz, reddet) => {
    const istek = https.get(adres, { headers: { 'User-Agent': 'MCBot' } }, (yanit) => {
      if ([301, 302, 303, 307, 308].includes(yanit.statusCode) && yanit.headers.location && yonlendirme < 5) {
        yanit.resume()
        return coz(indir(new URL(yanit.headers.location, adres).toString(), sinir, yonlendirme + 1))
      }
      if (yanit.statusCode !== 200) {
        yanit.resume()
        return reddet(new Error(`${adres} indirilemedi (${yanit.statusCode})`))
      }
      const parcalar = []
      let boy = 0
      yanit.on('data', (p) => {
        boy += p.length
        if (boy > sinir) { istek.destroy(); reddet(new Error('dosya çok büyük')) } else parcalar.push(p)
      })
      yanit.on('end', () => coz(Buffer.concat(parcalar)))
      yanit.on('error', reddet)
    })
    istek.on('error', reddet)
    istek.setTimeout(120000, () => istek.destroy(new Error('indirme zaman aşımı')))
  })
}

// Bilgisayarda kurulu Minecraft'ın o sürümü varsa onu kullan
function yerelJar(s) {
  const adaylar = []
  if (process.env.APPDATA) adaylar.push(path.join(process.env.APPDATA, '.minecraft'))
  adaylar.push(path.join(os.homedir(), '.minecraft'))
  adaylar.push(path.join(os.homedir(), 'Library', 'Application Support', 'minecraft'))
  for (const mc of adaylar) {
    const jar = path.join(mc, 'versions', s, s + '.jar')
    try { if (fs.statSync(jar).size > 1000000) return jar } catch (e) { /* yok */ }
  }
  return null
}

async function jarAl(s) {
  const yerel = yerelJar(s)
  if (yerel) {
    console.log(`[İkonlar] ${s} resimleri bilgisayardaki Minecraft'tan alınıyor`)
    return fs.readFileSync(yerel)
  }
  console.log(`[İkonlar] ${s} resimleri Mojang'dan indiriliyor (bir kereye mahsus, ~30 MB)`)
  const liste = JSON.parse(await indir(MANIFEST, 5 * 1024 * 1024))
  const surum = liste.versions.find((v) => v.id === s)
  if (!surum) throw new Error(`${s} sürümü Mojang listesinde yok`)
  const bilgi = JSON.parse(await indir(surum.url, 5 * 1024 * 1024))
  const istemci = bilgi.downloads && bilgi.downloads.client
  if (!istemci) throw new Error('oyun dosyasının adresi bulunamadı')
  const jar = await indir(istemci.url)
  if (istemci.sha1 && crypto.createHash('sha1').update(jar).digest('hex') !== istemci.sha1) {
    throw new Error('indirilen dosya bozuk (sha1 tutmadı)')
  }
  return jar
}

// ------------------------------------------------------------------ zip (jar) açma, ek kütüphanesiz
const GEREKLI = /^assets\/minecraft\/(textures\/(item|block)\/[a-z0-9_]+\.png|textures\/entity\/chest\/(normal|trapped|ender)\.png|models\/(item|block)\/[a-z0-9_]+\.json|items\/[a-z0-9_]+\.json)$/
function cikar(jar, hedef) {
  let son = -1
  for (let i = jar.length - 22; i >= Math.max(0, jar.length - 70000); i--) {
    if (jar.readUInt32LE(i) === 0x06054b50) { son = i; break }
  }
  if (son < 0) throw new Error('oyun dosyası okunamadı')
  let p = jar.readUInt32LE(son + 16)
  let sayi = 0
  while (p + 46 <= jar.length && jar.readUInt32LE(p) === 0x02014b50) {
    const yontem = jar.readUInt16LE(p + 10)
    const sikisik = jar.readUInt32LE(p + 20)
    const adBoy = jar.readUInt16LE(p + 28)
    const ekBoy = jar.readUInt16LE(p + 30)
    const notBoy = jar.readUInt16LE(p + 32)
    const yerel = jar.readUInt32LE(p + 42)
    const ad = jar.toString('utf8', p + 46, p + 46 + adBoy)
    p += 46 + adBoy + ekBoy + notBoy
    if (!GEREKLI.test(ad)) continue
    const veriBasi = yerel + 30 + jar.readUInt16LE(yerel + 26) + jar.readUInt16LE(yerel + 28)
    const ham = jar.subarray(veriBasi, veriBasi + sikisik)
    const veri = yontem === 0 ? ham : yontem === 8 ? zlib.inflateRawSync(ham) : null
    if (!veri) continue
    const yol = path.join(hedef, ad.slice('assets/minecraft/'.length))
    fs.mkdirSync(path.dirname(yol), { recursive: true })
    fs.writeFileSync(yol, veri)
    sayi++
  }
  if (sayi < 100) throw new Error('oyun dosyasında resim bulunamadı')
  return sayi
}

// Resimler hazır değilse arka planda hazırlamaya başla. Dönen: 'hazir' | 'iniyor' | 'hata'
function hazirla(s) {
  s = surumTemiz(s)
  if (!s) return 'hata'
  if (hazirMi(s)) return 'hazir'
  const d = durumlar[s]
  if (d && d.durum === 'iniyor') return 'iniyor'
  if (d && d.durum === 'hata' && Date.now() - d.zaman < 5 * 60000) return 'hata' // 5 dk sonra yeniden dener
  durumlar[s] = { durum: 'iniyor' }
  ;(async () => {
    const jar = await jarAl(s)
    const gecici = klasor(s) + '.yeni'
    fs.rmSync(gecici, { recursive: true, force: true })
    const sayi = cikar(jar, gecici)
    fs.rmSync(klasor(s), { recursive: true, force: true })
    fs.renameSync(gecici, klasor(s))
    fs.writeFileSync(path.join(klasor(s), 'TAMAM'), CIKARMA + '\n' + new Date().toISOString())
    console.log(`[İkonlar] ${s} hazır (${sayi} dosya)`)
    delete durumlar[s]
  })().catch((e) => {
    console.log('[İkonlar] hazırlanamadı:', e.message)
    durumlar[s] = { durum: 'hata', hata: e.message, zaman: Date.now() }
  })
  return 'iniyor'
}

// ------------------------------------------------------------------ eşya -> çizim tarifi
const temiz = (r) => String(r).replace(/^minecraft:/, '')
function jsonOku(s, rel) {
  try { return JSON.parse(fs.readFileSync(path.join(klasor(s), rel), 'utf8')) } catch (e) { return null }
}
const var_ = (s, rel) => fs.existsSync(path.join(klasor(s), rel))

// Renk değeri (işaretli tam sayı da olabilir) -> #rrggbb
const hex = (n) => '#' + ((Number(n) >>> 0) & 0xffffff).toString(16).padStart(6, '0')
const CIMEN = '#91bd59'
const YAPRAK = { spruce_leaves: '#619961', birch_leaves: '#80a755' }
function tonRengi(t) {
  if (!t) return null
  const tur = temiz(t.type || '')
  if (tur === 'constant' && t.value !== undefined) return hex(t.value)
  if (tur === 'grass') return CIMEN
  if (t.default !== undefined) return hex(t.default)
  return null
}
// Gri çizilip oyunda boyanan dokular için tahmini renk (items/*.json'da bilgi yoksa)
function adaGoreTon(doku) {
  const ad = doku.split('/').pop()
  if (YAPRAK[ad]) return YAPRAK[ad]
  if (/leaves/.test(ad) && !/(cherry|azalea|pale_oak)/.test(ad)) return '#48b518'
  if (/^(grass_block_top|short_grass|tall_grass_(top|bottom)|grass|fern|large_fern_(top|bottom)|vine|lily_pad|sugar_cane|grass_block_side_overlay)$/.test(ad)) return CIMEN
  if (/^(water_still|water_flow)$/.test(ad)) return '#3f76e4'
  return null
}

// Sandıklar modelsiz (oyun özel çiziyor): sandık dokusundan kutu
const SANDIK = { chest: 'normal', trapped_chest: 'trapped', ender_chest: 'ender' }
function sandikIkonu(s, tur) {
  const d = `entity/chest/${tur}`
  if (!var_(s, `textures/${d}.png`)) return null
  // 64x64 doku; uv birimi doku genişliğinin 1/16'sı (= 4 piksel)
  return {
    tip: 'kup', kutu: [1, 0, 1, 15, 14, 15],
    ust: { doku: d, uv: [3.5, 0, 7, 3.5] },
    sol: { doku: d, uv: [3.5, 8.25, 7, 10.75] },
    sag: { doku: d, uv: [0, 8.25, 3.5, 10.75] },
  }
}

function ikonBul(s, ad) {
  const tanim = jsonOku(s, `items/${ad}.json`) // 1.21.4+: eşyanın modeli ve renkleri
  const tonlar = []
  let modelAdi = null
  if (tanim) {
    const yaz = JSON.stringify(tanim)
    const m = yaz.match(/"model"\s*:\s*"([^"]+)"/)
    // asıl model dosyası varsa o (pusula, arbalet gibi durumlu eşyalarda ilk bulunan model başka hal olabilir)
    if (var_(s, `models/item/${ad}.json`)) modelAdi = `item/${ad}`
    else if (m) modelAdi = temiz(m[1])
    const tl = yaz.match(/"tints"\s*:\s*(\[[^\]]*\])/)
    if (tl) { try { for (const t of JSON.parse(tl[1])) tonlar.push(tonRengi(t)) } catch (e) { /* önemsiz */ } }
  }
  if (!modelAdi && var_(s, `models/item/${ad}.json`)) modelAdi = `item/${ad}`
  if (SANDIK[ad]) return sandikIkonu(s, SANDIK[ad])
  if (!modelAdi) {
    if (var_(s, `textures/item/${ad}.png`)) return { tip: 'duz', katmanlar: [{ doku: `item/${ad}` }] }
    return null
  }

  // Model zinciri: dokuları ve ilk bulunan elemanları topla
  const zincir = []
  const dokular = {}
  let elemanlar = null
  let ad2 = modelAdi
  for (let i = 0; i < 25 && ad2; i++) {
    zincir.push(ad2)
    const m = jsonOku(s, `models/${ad2}.json`)
    if (!m) break
    if (m.textures) for (const [k, v] of Object.entries(m.textures)) if (!(k in dokular)) dokular[k] = v
    if (!elemanlar && Array.isArray(m.elements)) elemanlar = m.elements
    ad2 = m.parent ? temiz(m.parent) : null
  }
  const coz = (v) => {
    for (let i = 0; i < 10 && typeof v === 'string' && v.startsWith('#'); i++) v = dokular[v.slice(1)]
    if (typeof v !== 'string' || v.startsWith('#')) return null
    const d = temiz(v)
    return /^(block|item)\/[a-z0-9_]+$/.test(d) && var_(s, `textures/${d}.png`) ? d : null
  }

  // Düz eşya (kılıç, elma, meşale...): katmanlar üst üste
  if (zincir.includes('builtin/generated') || !elemanlar) {
    const katmanlar = []
    for (let i = 0; i < 5; i++) {
      const d = coz(dokular['layer' + i])
      if (d) katmanlar.push({ doku: d, renk: tonlar[i] || (d.startsWith('block/') ? adaGoreTon(d) : null) })
    }
    if (katmanlar.length) return { tip: 'duz', katmanlar }
    if (var_(s, `textures/item/${ad}.png`)) return { tip: 'duz', katmanlar: [{ doku: `item/${ad}` }] }
    return null
  }

  // Blok: kutu olarak çiz (üst, sol = kuzey yüzü, sağ = doğu yüzü)
  let x0 = 16, y0 = 16, z0 = 16, x1 = 0, y1 = 0, z1 = 0
  for (const e of elemanlar) {
    if (!e.from || !e.to) continue
    x0 = Math.min(x0, e.from[0]); y0 = Math.min(y0, e.from[1]); z0 = Math.min(z0, e.from[2])
    x1 = Math.max(x1, e.to[0]); y1 = Math.max(y1, e.to[1]); z1 = Math.max(z1, e.to[2])
  }
  if (x1 <= x0 || y1 <= y0 || z1 <= z0) return null
  const varsayilanUv = (yon, e) => {
    const [a, b, c] = e.from, [d, f, g] = e.to
    if (yon === 'up' || yon === 'down') return [a, c, d, g]
    if (yon === 'north' || yon === 'south') return [16 - d, 16 - f, 16 - a, 16 - b]
    return [16 - g, 16 - f, 16 - c, 16 - b]
  }
  const yuz = (yonler) => {
    for (const yon of yonler) {
      let en = null
      let alan = -1
      for (const e of elemanlar) {
        const f = e.faces && e.faces[yon]
        if (!f || !e.from || !e.to) continue
        const d = coz(f.texture)
        if (!d) continue
        let uv = f.uv || varsayilanUv(yon, e)
        const a = Math.abs((uv[2] - uv[0]) * (uv[3] - uv[1])) || 0.01
        if (a > alan) {
          alan = a
          // eleman kutudan küçükse (merdivenin alt yarısı gibi) dokuyu kutunun tamamına göre al
          const tam = varsayilanUv(yon, { from: [x0, y0, z0], to: [x1, y1, z1] }).map((n) => Math.max(0, Math.min(16, n)))
          const alanTam = Math.abs((tam[2] - tam[0]) * (tam[3] - tam[1]))
          if (alanTam > a + 0.01) uv = tam
          const ton = f.tintindex !== undefined ? (tonlar[f.tintindex] || adaGoreTon(d) || CIMEN) : null
          en = { doku: d, uv, renk: ton }
        }
      }
      if (en) return en
    }
    return null
  }
  const ust = yuz(['up', 'north', 'south'])
  const sol = yuz(['north', 'south', 'west', 'east'])
  const sag = yuz(['east', 'west', 'south', 'north'])
  if (!ust && !sol && !sag) return null
  return { tip: 'kup', kutu: [x0, y0, z0, x1, y1, z1], ust, sol, sag }
}

// Panel için: verilen eşya adlarının çizim tarifleri
function ikonlar(s, adlar) {
  s = surumTemiz(s)
  const durum = hazirla(s)
  if (durum !== 'hazir') return { durum, hata: durumlar[s] && durumlar[s].hata }
  const ob = onbellek[s] || (onbellek[s] = new Map())
  const sonuc = {}
  for (const ad of adlar.slice(0, 80)) {
    if (!/^[a-z0-9_]+$/.test(ad)) continue
    if (!ob.has(ad)) {
      let t = null
      try { t = ikonBul(s, ad) } catch (e) { t = null }
      ob.set(ad, t)
    }
    sonuc[ad] = ob.get(ad)
  }
  return { durum, ikonlar: sonuc }
}

// Panel için: bir dokunun png dosyası (yoksa null)
function doku(s, yol) {
  s = surumTemiz(s)
  if (!hazirMi(s) || !/^(block|item|entity\/chest)\/[a-z0-9_]+$/.test(String(yol))) return null
  try { return fs.readFileSync(path.join(klasor(s), 'textures', yol + '.png')) } catch (e) { return null }
}

module.exports = { ikonlar, doku, hazirla }
