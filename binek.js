// binek.js — At sürme ve tekne yolculuğu (Lite, deneme).
// !at              : yakındaki ata (eşek, katır, deve de olur) biner
// !at git x z      : ata binip oraya sürer, varınca iner (!at git x z kal -> inmez)
// !at git noktaAdi : kayıtlı noktaya sürer
// !tekne / !tekne git x z / !tekne git noktaAdi : aynısı tekneyle, sadece suda (tekne yoksa envanterdekini suya koyar)
// !in              : bindiği şeyden iner
// Not: Minecraft'ta binek hareketini oyuncu (bot) hesaplar. mineflayer bunu yapmadığı için burada
// adım adım konum gönderiyoruz (normal at/tekne hızında). At evcil ve eyerli olmalı.
// Modülde ortak durum yok.

const { goals, Movements } = require('mineflayer-pathfinder')

const AT = ['horse', 'donkey', 'mule', 'camel', 'skeleton_horse', 'zombie_horse']
const tekneMi = (ad) => /boat|raft/.test(String(ad || ''))
const bekle = (ms) => new Promise((r) => setTimeout(r, ms))
const HIZ = { at: 0.38, tekne: 0.32 } // tik başına blok (~7,5 ve ~6,5 blok/sn)

function yakin(bot, tur) {
  return Object.values(bot.entities)
    .filter((e) => e !== bot.entity && (tur === 'at' ? AT.includes(e.name) : tekneMi(e.name)) && e.position.distanceTo(bot.entity.position) <= 16)
    .sort((a, b) => a.position.distanceTo(bot.entity.position) - b.position.distanceTo(bot.entity.position))[0]
}

const katiMi = (b) => b && b.boundingBox === 'block'
const suMu = (b) => b && (b.name === 'water' || (b.getProperties && b.getProperties().waterlogged))

// Tekne yoksa envanterdekini yakındaki suya koy
async function tekneKoy(bot) {
  const it = bot.inventory.items().find((x) => tekneMi(x.name))
  if (!it) return null
  const su = bot.findBlock({ matching: (b) => b.name === 'water', maxDistance: 6, useExtraInfo: (b) => { const u = bot.blockAt(b.position.offset(0, 1, 0)); return u && u.name === 'air' } })
  if (!su) return null
  await bot.equip(it, 'hand')
  if (su.position.distanceTo(bot.entity.position) > 3.5) {
    try { await bot.pathfinder.goto(new goals.GoalNear(su.position.x, su.position.y, su.position.z, 2)) } catch (e) { /* olduğu yerden dene */ }
  }
  await bot.lookAt(su.position.offset(0.5, 0.9, 0.5), true)
  bot.activateItem() // tekne bakılan suya konur
  await bekle(800)
  return yakin(bot, 'tekne')
}

async function bin(bot, tur) {
  if (bot.vehicle) return bot.vehicle
  let e = yakin(bot, tur)
  if (!e && tur === 'tekne') e = await tekneKoy(bot)
  if (!e) throw new Error(tur === 'at' ? '16 blok içinde at yok.' : 'Yakında tekne yok (envanterde tekne varsa suyun yanında yaz).')
  // Tekne suda olduğu için kıyıya kadar gelebiliriz: 3 blok yakını yeter
  const yakinlik = tur === 'tekne' ? 2.5 : 1.5
  if (e.position.distanceTo(bot.entity.position) > yakinlik + 0.5) {
    try { await bot.pathfinder.goto(new goals.GoalNear(e.position.x, e.position.y, e.position.z, yakinlik)) } catch (x) { /* yürümüş olabilir */ }
  }
  for (let deneme = 0; deneme < 4 && !bot.vehicle; deneme++) {
    if (!bot.entities[e.id]) break
    if (e.position.distanceTo(bot.entity.position) > 3.2) throw new Error(tur === 'tekne' ? 'Tekneye yaklaşamadım (kıyıdan 3 blok içinde olmalı).' : 'Ata yaklaşamadım.')
    await bot.lookAt(e.position.offset(0, 0.4, 0), true)
    bot.mount(e)
    for (let i = 0; i < 10 && !bot.vehicle; i++) await bekle(100)
  }
  if (!bot.vehicle) throw new Error('Binemedim.')
  await bekle(800)
  if (!bot.vehicle) throw new Error(tur === 'at' ? 'At beni attı (evcil değil). Önce evcilleştir ve eyer tak.' : 'Tekneden düştüm.')
  return bot.vehicle
}

// Bir sonraki adımın yüksekliği: at için yer (en fazla 1 blok çıkar, 3 blok iner), tekne için su yüzeyi
function sonrakiY(bot, tur, x, y, z) {
  if (tur === 'tekne') {
    const ic = bot.blockAt(new (require('vec3').Vec3)(x, Math.floor(y + 0.3) - 1, z))
    const ust = bot.blockAt(new (require('vec3').Vec3)(x, Math.floor(y + 0.3), z))
    if (suMu(ic) && (!ust || ust.boundingBox === 'empty')) return y
    return null
  }
  const V = require('vec3').Vec3
  const taban = Math.floor(y)
  for (let dy = 1; dy >= -3; dy--) {
    const alt = bot.blockAt(new V(x, taban + dy - 1, z))
    const ayak = bot.blockAt(new V(x, taban + dy, z))
    const bas = bot.blockAt(new V(x, taban + dy + 1, z))
    const bas2 = bot.blockAt(new V(x, taban + dy + 2, z))
    if (!alt || !ayak || !bas) return null // yüklenmemiş yer
    if (katiMi(alt) && !katiMi(ayak) && !katiMi(bas) && !katiMi(bas2)) {
      if (alt.name === 'lava' || ayak.name === 'lava') return null
      return taban + dy
    }
    if (suMu(ayak) && !katiMi(bas)) return null // suya girmesin
  }
  return null
}

// At için yol: yürüyerek gidilecek yolu hesapla (kazma, blok koyma, parkur yok; en fazla 3 blok iniş)
async function yolBul(bot, bas, hedef) {
  const m = new Movements(bot)
  m.canDig = false
  m.allowParkour = false
  m.allow1by1towers = false
  m.scafoldingBlocks = []
  m.maxDropDown = 3
  m.liquidCost = 1000
  const gen = bot.pathfinder.getPathFromTo(m, bas, new goals.GoalNearXZ(hedef.x, hedef.z, 1), { timeout: 4000 })
  let son = null
  for (let i = 0; i < 400; i++) {
    const { value, done } = gen.next()
    if (value && value.result) son = value.result
    if (done || !son || son.status !== 'partial') break
    await bekle(0)
  }
  return son && son.path && son.path.length ? son.path : null
}

async function sur(bot, tur, hedef, kal, cevap, dur) {
  if (tur === 'at') return atSur(bot, hedef, kal, cevap, dur)
  const arac = await bin(bot, tur)
  const hiz = HIZ[tur]
  let duzeltme = 0
  const dinle = (p) => { duzeltme++; arac.position.set(p.x, p.y, p.z) }
  bot._client.on('vehicle_move', dinle)
  const baslangic = Date.now()
  try {
    for (let adim = 0; !dur(); adim++) {
      if (!bot.vehicle) throw new Error('Binekten düştüm.')
      const p = arac.position
      const dx = hedef.x + 0.5 - p.x
      const dz = hedef.z + 0.5 - p.z
      const uz = Math.hypot(dx, dz)
      if (uz < 1.5) break
      const s = Math.min(hiz, uz)
      const nx = p.x + (dx / uz) * s
      const nz = p.z + (dz / uz) * s
      const ny = sonrakiY(bot, tur, Math.floor(nx), p.y, Math.floor(nz))
      if (ny === null) throw new Error(tur === 'tekne' ? `Önüm kara ya da tıkalı (${Math.floor(p.x)} ${Math.floor(p.z)}). Kalan: ${Math.round(uz)} blok.` : `Yol tıkalı (${Math.floor(p.x)} ${Math.floor(p.z)}). Kalan: ${Math.round(uz)} blok.`)
      const yaw = Math.atan2(-dx, -dz)
      arac.position.set(nx, ny, nz)
      bot._client.write('vehicle_move', { x: nx, y: ny, z: nz, yaw: ((Math.PI - yaw) * 180) / Math.PI, pitch: 0, onGround: tur === 'at' })
      if (adim % 10 === 0) bot.look(yaw, 0, true).catch(() => {})
      if (duzeltme > 20 && duzeltme > adim / 3) throw new Error('Sunucu bineği hareket ettirmeme izin vermiyor (at eyerli mi?).')
      if (Date.now() - baslangic > 20 * 60 * 1000) throw new Error('Yolculuk 20 dakikayı geçti, durdum.')
      await bekle(50)
    }
  } finally {
    bot._client.removeListener('vehicle_move', dinle)
    if (!kal && bot.vehicle) { try { bot.dismount() } catch (e) { /* zaten indi */ } }
  }
  if (!dur()) cevap(`Vardım: ${hedef.x} ${hedef.z}`)
}

async function atSur(bot, hedef, kal, cevap, dur) {
  const arac = await bin(bot, 'at')
  const hiz = HIZ.at
  let duzeltme = 0
  const dinle = (p) => { duzeltme++; arac.position.set(p.x, p.y, p.z) }
  bot._client.on('vehicle_move', dinle)
  const baslangic = Date.now()
  let hata = 0
  let adim = 0
  try {
    while (!dur()) {
      if (!bot.vehicle) throw new Error('Attan düştüm.')
      const p = arac.position
      if (Math.hypot(hedef.x + 0.5 - p.x, hedef.z + 0.5 - p.z) < 1.5) break
      const yol = await yolBul(bot, p.clone(), hedef)
      if (!yol) throw new Error(`Oraya at için yol bulamadım (${Math.floor(p.x)} ${Math.floor(p.z)}).`)
      let tikandi = false
      for (const n of yol) {
        while (!dur()) {
          const q = arac.position
          const dx = n.x + 0.5 - q.x
          const dz = n.z + 0.5 - q.z
          const uz = Math.hypot(dx, dz)
          if (uz < 0.4) break
          const s = Math.min(hiz, uz)
          const nx = q.x + (dx / uz) * s
          const nz = q.z + (dz / uz) * s
          const ny = sonrakiY(bot, 'at', Math.floor(nx), q.y, Math.floor(nz))
          if (ny === null) { tikandi = true; break }
          const yaw = Math.atan2(-dx, -dz)
          arac.position.set(nx, ny, nz)
          bot.entity.position.set(nx, ny, nz) // yol hesabı ve yakındaki bloklar için botun yeri de bineğin yeri
          bot._client.write('vehicle_move', { x: nx, y: ny, z: nz, yaw: ((Math.PI - yaw) * 180) / Math.PI, pitch: 0, onGround: true })
          if (adim++ % 10 === 0) bot.look(yaw, 0, true).catch(() => {})
          if (duzeltme > 20 && duzeltme > adim / 3) throw new Error('Sunucu atı hareket ettirmeme izin vermiyor (at eyerli mi?).')
          if (Date.now() - baslangic > 20 * 60 * 1000) throw new Error('Yolculuk 20 dakikayı geçti, durdum.')
          await bekle(50)
        }
        if (tikandi || dur()) break
      }
      if (tikandi && ++hata > 5) throw new Error(`Yol tıkalı, 5 kez başka yol denedim (${Math.floor(arac.position.x)} ${Math.floor(arac.position.z)}).`)
    }
  } finally {
    bot._client.removeListener('vehicle_move', dinle)
    if (!kal && bot.vehicle) { try { bot.dismount() } catch (e) { /* zaten indi */ } }
  }
  if (!dur()) cevap(`Vardım: ${hedef.x} ${hedef.z}`)
}

// args: ['git', x, z] | ['git', ad] | []   noktaBul: kayıtlı nokta (bot.js'ten)
async function yap(bot, tur, cevap, args, dur, noktaBul) {
  const a = args || []
  if (!a.length) { await bin(bot, tur); cevap(tur === 'at' ? 'Ata bindim. Sürmek için: !at git x z' : 'Tekneye bindim. Gitmek için: !tekne git x z'); return }
  if (a[0] !== 'git') throw new Error(`Kullanım: !${tur}, !${tur} git x z [kal], !${tur} git noktaAdi`)
  const kal = a.includes('kal')
  let hedef = null
  const sayilar = a.slice(1).filter((x) => /^-?\d+$/.test(x)).map(Number)
  if (sayilar.length >= 2) hedef = { x: sayilar[0], z: sayilar[sayilar.length === 3 ? 2 : 1] }
  else if (a[1]) { const n = noktaBul(a[1]); if (n) hedef = { x: n.x, z: n.z } }
  if (!hedef) throw new Error('Hedef anlaşılmadı. Örnek: !' + tur + ' git 100 -200  ya da  !' + tur + ' git ev')
  await sur(bot, tur, hedef, kal, cevap, dur)
}

function in_(bot) {
  if (!bot.vehicle) return false
  bot.dismount()
  return true
}

module.exports = { yap, in: in_ }
