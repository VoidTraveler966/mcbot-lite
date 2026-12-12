// tehlike.js — PvP dışında tehlikede kendini koruma (varsayılan açık).
//  - Canı 8 ve altına düşünce envanterde totem varsa sol ele alır.
//  - Can iyiyken sol el boşsa (ya da totem duruyorsa) kalkanı sol ele alır.
//  - Kalkan sol eldeyken yakında saldıran yaratık varsa (creeper patlarken, iskelet nişan alırken,
//    yakın dövüşçü 3 blok içindeyken) ona dönüp kalkanı kaldırır. Kazarken ya da yürürken kalkan kaldırmaz.
//  - !tehlike ac / kapat / durum
// durumAl(): { pvp, mesgul } — PvP sürerken bu modül hiçbir şey yapmaz (pvp.js kendi işini görür).

const durumlar = new WeakMap() // bot -> { acik, kalkanda, son }

const YAKIN_DOVUS = new Set(['zombie', 'husk', 'drowned', 'zombie_villager', 'spider', 'cave_spider', 'vindicator', 'piglin_brute',
  'zombified_piglin', 'hoglin', 'zoglin', 'silverfish', 'endermite', 'wither_skeleton', 'ravager', 'warden', 'breeze'])
const UZAK = new Set(['skeleton', 'stray', 'bogged', 'pillager', 'blaze', 'ghast'])

function sol(bot) { return bot.inventory.slots[45] }
function bul(bot, ad) { return bot.inventory.items().find((i) => i.name === ad) }

async function solaAl(bot, esya) {
  try { await bot.equip(esya, 'off-hand') } catch (e) { /* başka işle çakıştı, sonra dener */ }
}

function tehlikeliYaratik(bot) {
  const ben = bot.entity.position
  let enYakin = null
  let enAz = Infinity
  for (const e of Object.values(bot.entities)) {
    if (!e || e === bot.entity || e.type === 'player' || !e.name) continue
    const d = e.position.distanceTo(ben)
    let tehlike = false
    if (e.name === 'creeper') tehlike = d < 5
    else if (YAKIN_DOVUS.has(e.name)) tehlike = d < 3.2
    else if (UZAK.has(e.name)) tehlike = d < 16
    if (tehlike && d < enAz) { enAz = d; enYakin = e }
  }
  return enYakin
}

async function tik(bot, d, durumAl) {
  if (!d.acik || !bot.entity || bot.health <= 0) return
  const s = durumAl()
  if (s.pvp) { d.kalkanda = false; return }
  const solEl = sol(bot)

  // 1) Can azsa totem
  if (bot.health <= 8) {
    if (!solEl || solEl.name !== 'totem_of_undying') {
      const t = bul(bot, 'totem_of_undying')
      if (t) { d.kalkanda = false; await solaAl(bot, t); console.log('[Tehlike] Canım az, totemi sol ele aldım.') }
    }
  } else if (bot.health >= 14 && (!solEl || solEl.name === 'totem_of_undying')) {
    // 2) Can iyiyse kalkan (totem envantere geri döner)
    const k = bul(bot, 'shield')
    if (k && Date.now() - d.son > 5000) { d.son = Date.now(); await solaAl(bot, k) }
  }

  // 3) Kalkan kaldırma
  const kalkanVar = sol(bot) && sol(bot).name === 'shield'
  const kaziyor = Boolean(bot.targetDigBlock) || Boolean(bot.pathfinder && bot.pathfinder.isMoving()) // yürürken/kazarken bakışı bozmasın
  const yaratik = kalkanVar && !kaziyor ? tehlikeliYaratik(bot) : null
  if (yaratik) {
    try { await bot.lookAt(yaratik.position.offset(0, yaratik.height * 0.8, 0), true) } catch (e) { /* yok */ }
    if (!d.kalkanda) { bot.activateItem(true); d.kalkanda = true }
  } else if (d.kalkanda) {
    bot.deactivateItem()
    d.kalkanda = false
  }
}

function baslat(bot, durumAl) {
  const d = { acik: true, kalkanda: false, son: 0, calisiyor: false }
  durumlar.set(bot, d)
  const zaman = setInterval(async () => {
    if (d.calisiyor) return
    d.calisiyor = true
    try { await tik(bot, d, durumAl) } catch (e) { /* bir sonraki turda */ } finally { d.calisiyor = false }
  }, 250)
  bot.once('end', () => clearInterval(zaman))
}

function komut(bot, parcalar, cevap) {
  const d = durumlar.get(bot)
  if (!d) return cevap('Tehlike koruması hazır değil.')
  const alt = (parcalar[1] || '').toLowerCase()
  if (alt === 'ac' || alt === 'aç') { d.acik = true; return cevap('Tehlike koruması açık: canım azalınca totem, yaratık gelince kalkan.') }
  if (alt === 'kapat') {
    d.acik = false
    if (d.kalkanda) { bot.deactivateItem(); d.kalkanda = false }
    return cevap('Tehlike koruması kapandı.')
  }
  cevap(`Tehlike koruması ${d.acik ? 'açık' : 'kapalı'}. Totem: ${bul(bot, 'totem_of_undying') || (sol(bot) && sol(bot).name === 'totem_of_undying') ? 'var' : 'yok'}, kalkan: ${bul(bot, 'shield') || (sol(bot) && sol(bot).name === 'shield') ? 'var' : 'yok'}. (!tehlike ac / kapat)`)
}

module.exports = { baslat, komut }
