// turkce.js — eşya adlarını Türkçe yapar (paneldeki envanter için).
// Minecraft'ın kendi Türkçe dil dosyası (tr_tr.json) ilk gerektiğinde Mojang'ın resmi sunucusundan
// bir kez indirilir ve veri klasöründe "dil" altında saklanır. İnemezse İngilizce ad kalır.

const fs = require('fs')
const path = require('path')
const https = require('https')
const ayarlar = require('./ayarlar')

const KOK = path.join(ayarlar.KLASOR, 'dil')
const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const sozlukler = {} // sürüm -> { anahtar: Türkçe } | 'iniyor' | 'hata'

function indir(adres) {
  return new Promise((coz, reddet) => {
    const istek = https.get(adres, { headers: { 'User-Agent': 'MCBot' } }, (y) => {
      if (y.statusCode !== 200) { y.resume(); return reddet(new Error(adres + ' ' + y.statusCode)) }
      const p = []
      y.on('data', (d) => p.push(d))
      y.on('end', () => coz(Buffer.concat(p)))
      y.on('error', reddet)
    })
    istek.on('error', reddet)
    istek.setTimeout(60000, () => istek.destroy(new Error('zaman aşımı')))
  })
}

async function hazirla(surum) {
  const dosya = path.join(KOK, String(surum).replace(/[^0-9A-Za-z._-]/g, '') + '.json')
  try { sozlukler[surum] = JSON.parse(fs.readFileSync(dosya, 'utf8')); return } catch (e) { /* yok, indir */ }
  sozlukler[surum] = 'iniyor'
  try {
    const liste = JSON.parse(await indir(MANIFEST))
    const s = liste.versions.find((v) => v.id === surum)
    if (!s) throw new Error('sürüm yok')
    const bilgi = JSON.parse(await indir(s.url))
    const dizin = JSON.parse(await indir(bilgi.assetIndex.url))
    const nesne = dizin.objects['minecraft/lang/tr_tr.json']
    if (!nesne) throw new Error('Türkçe dil dosyası yok')
    const dil = JSON.parse(await indir(`https://resources.download.minecraft.net/${nesne.hash.slice(0, 2)}/${nesne.hash}`))
    // Sadece eşya ve blok adlarını sakla
    const kisa = {}
    for (const [k, v] of Object.entries(dil)) if (/^(item|block)\.minecraft\.[a-z0-9_]+$/.test(k)) kisa[k] = v
    fs.mkdirSync(KOK, { recursive: true })
    fs.writeFileSync(dosya, JSON.stringify(kisa))
    sozlukler[surum] = kisa
    console.log('[Türkçe] eşya adları hazır.')
  } catch (e) {
    sozlukler[surum] = 'hata'
    console.log('[Türkçe] dil dosyası alınamadı:', e.message)
  }
}

// Eşyanın Türkçe adı; henüz hazır değilse (ilk dakika) İngilizce adı döner ve arkada indirmeye başlar
function cevir(surum, ad, yedek) {
  const s = sozlukler[surum]
  if (s === undefined) { hazirla(surum); return yedek || ad }
  if (typeof s !== 'object') return yedek || ad
  return s['item.minecraft.' + ad] || s['block.minecraft.' + ad] || yedek || ad
}

module.exports = { cevir, hazirla }
