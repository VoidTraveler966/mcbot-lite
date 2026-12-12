// pvp.js — öğrenen PvP.
// Bot birkaç dövüş taktiği (stil) bilir. Her dövüşte birini seçer, sonucu (kazandı mı, kaç vurdu,
// kaç yedi) pvp.json dosyasına yazar. Zamanla en çok kazandıran taktiği daha sık seçer, ama
// arada diğerlerini de dener (rakip değişirse en iyisi de değişebilir). Öğrendikleri kalıcıdır.
// Ayrıca öğrendiği iki seçim daha var (eşyası varsa):
//   sol el: kalkan mı totem mi · uzaktaki rakibe: yay/arbaletle mi vursun, koşup yaklaşsın mı
// Her zaman yaptıkları: rakip kalkanla korunuyorsa baltayla kalkanını kırar; canı azalınca
// iyileşir (fırlatılan/içilen can iksiri, altın elma, yenilenme iksiri, yemek); güç iksiri varsa dövüş başında içer.

const fs = require('fs')
const path = require('path')
const { goals } = require('mineflayer-pathfinder')
const ayarlar = require('./ayarlar')
// Lite: inci/su/olta, kristal ve öğrenen PvP yok (Ultra, web panelinde)
const pvp2 = { yeniDurum: () => ({}), hamle: () => null }
const kristal = { kitVar: () => false, yeniDurum: () => ({}), hamle: () => null }
const ogren = { ayar: () => ({}), basla: () => null, bitir: () => {}, gozlem: () => {} }

const DOSYA = path.join(ayarlar.KLASOR, 'pvp.json')

// kritik: zıplayıp düşerken vurur (1,5 kat hasar) · yan: sağa sola kayarak vurulmayı zorlaştırır
// wtap: vurduktan sonra koşmayı bir an bırakır (rakibi daha çok geri savurur)
// mesafe: rakiple arasında tutmaya çalıştığı uzaklık · kac: canı bu kadara inince iyileşir
const STILLER = [
  { ad: 'kritik', kritik: true, yan: false, wtap: false, mesafe: 2.8, kac: 6 },
  { ad: 'kritik+yan', kritik: true, yan: true, wtap: false, mesafe: 2.8, kac: 6 },
  { ad: 'hızlı', kritik: false, yan: false, wtap: true, mesafe: 2.6, kac: 6 },
  { ad: 'hızlı+yan', kritik: false, yan: true, wtap: true, mesafe: 2.6, kac: 6 },
  { ad: 'uzak+yan', kritik: true, yan: true, wtap: true, mesafe: 3.1, kac: 6 },
  { ad: 'ihtiyatlı', kritik: true, yan: true, wtap: false, mesafe: 3.0, kac: 10 },
]
const ESYA_SECIM = { sol: ['kalkan', 'totem'], menzil: ['yay', 'yaklas'] }

function oku() {
  try {
    const v = JSON.parse(fs.readFileSync(DOSYA, 'utf8'))
    v.stiller = v.stiller || {}
    v.secim = v.secim || {}
    return v
  } catch (e) { return { stiller: {}, secim: {} } }
}
function yaz(v) {
  try {
    fs.mkdirSync(path.dirname(DOSYA), { recursive: true })
    fs.writeFileSync(DOSYA, JSON.stringify(v, null, 1))
  } catch (e) { console.log('[PvP] kaydedilemedi:', e.message) }
}

// Seçeneklerden biri: hiç denenmemiş varsa o; yoksa ortalama puanı yüksek olan, az denenenlere biraz şans (UCB)
function sec(kayitlar, adlar) {
  const denenmemis = adlar.filter((a) => !kayitlar[a] || !kayitlar[a].oyun)
  if (denenmemis.length) return denenmemis[Math.floor(Math.random() * denenmemis.length)]
  const toplam = adlar.reduce((t, a) => t + kayitlar[a].oyun, 0)
  let en = adlar[0]
  let enPuan = -1
  for (const a of adlar) {
    const k = kayitlar[a]
    const puan = k.puan / k.oyun + Math.sqrt((1.5 * Math.log(toplam)) / k.oyun)
    if (puan > enPuan) { enPuan = puan; en = a }
  }
  return en
}
const stilSec = () => STILLER.find((s) => s.ad === sec(oku().stiller, STILLER.map((x) => x.ad)))

function kaydet(stil, secimler, kazandi, vurdu, yedi) {
  const v = oku()
  // puan 0..1: kazanmak 0.7, vuruş/yeme oranı 0.3 (berabere biten dövüşte de bir şey öğrensin)
  const puan = (kazandi ? 0.7 : 0) + 0.3 * (vurdu + yedi ? vurdu / (vurdu + yedi) : 0.5)
  const ekle = (yer, ad) => {
    const k = yer[ad] || (yer[ad] = { oyun: 0, galibiyet: 0, puan: 0 })
    k.oyun++
    if (kazandi) k.galibiyet++
    k.puan += puan
  }
  ekle(v.stiller, stil)
  for (const [grup, ad] of Object.entries(secimler)) ekle(v.secim[grup] || (v.secim[grup] = {}), ad)
  yaz(v)
}

function ozet() {
  const v = oku()
  const liste = STILLER.filter((s) => v.stiller[s.ad] && v.stiller[s.ad].oyun).map((s) => ({ ad: s.ad, ...v.stiller[s.ad] }))
  if (!liste.length) return 'Henüz hiç dövüşmedim. !pvp oyuncuadı ya da !antrenman 20 yaz.'
  const oyun = liste.reduce((t, k) => t + k.oyun, 0)
  const gal = liste.reduce((t, k) => t + k.galibiyet, 0)
  const ort = (k) => k.puan / k.oyun
  liste.sort((a, b) => ort(b) - ort(a))
  const en = liste[0]
  let yazi = `${oyun} dövüş, ${gal} galibiyet (%${Math.round((100 * gal) / oyun)}). En iyi taktiğim: ${en.ad} ` +
    `(${en.oyun} dövüşte %${Math.round((100 * en.galibiyet) / en.oyun)} kazandı).`
  const ADI = { kalkan: 'kalkan', totem: 'totem', yay: 'uzaktan ok', yaklas: 'koşup yaklaşmak' }
  for (const grup of Object.keys(ESYA_SECIM)) {
    const g = v.secim[grup] || {}
    const s = ESYA_SECIM[grup].filter((a) => g[a] && g[a].oyun >= 3).sort((a, b) => ort(g[b]) - ort(g[a]))
    if (s.length === 2) yazi += ` ${ADI[s[0]]} > ${ADI[s[1]]}.`
  }
  return yazi
}

function unut() { yaz({ stiller: {}, secim: {} }) }

// Elindekine göre iki vuruş arası (tik). Tam güçlü vuruş için beklemek gerekir.
function beklemeTik(bot) {
  const ad = bot.heldItem ? bot.heldItem.name : ''
  if (ad.endsWith('_sword')) return 13
  if (ad.endsWith('_axe')) return /wooden|stone/.test(ad) ? 25 : 21
  if (ad === 'trident') return 19
  if (ad.endsWith('_shovel') || ad.endsWith('_pickaxe') || ad.endsWith('_hoe')) return 17
  return 6
}

const SIRA = ['netherite', 'diamond', 'iron', 'stone', 'golden', 'wooden']
const enIyi = (bot, son) => bot.inventory.items().filter((it) => it.name.endsWith(son))
  .sort((a, b) => SIRA.indexOf(a.name.split('_')[0]) - SIRA.indexOf(b.name.split('_')[0]))[0]

async function silahAl(bot) {
  const silah = enIyi(bot, '_sword') || enIyi(bot, '_axe')
  if (silah && (!bot.heldItem || bot.heldItem.name !== silah.name)) {
    try { await bot.equip(silah, 'hand') } catch (e) { /* elindekiyle dövüşür */ }
  }
}

// İksirin türü (1.21: potion_contents bileşenindeki kayıt numarası)
const IKSIR_NO = { 13: 'swiftness', 14: 'swiftness', 15: 'swiftness', 24: 'healing', 25: 'healing', 31: 'regeneration', 32: 'regeneration', 33: 'regeneration', 34: 'strength', 35: 'strength', 36: 'strength' }
function iksirTuru(it) {
  const pc = it.componentMap && it.componentMap.get('potion_contents')
  const d = pc && pc.data
  const no = d && (d.potionId ?? d.potion_id ?? (typeof d.potion === 'number' ? d.potion : undefined))
  if (no !== undefined && IKSIR_NO[no]) return IKSIR_NO[no]
  const yazi = JSON.stringify(d || it.nbt || '')
  for (const t of ['healing', 'regeneration', 'strength', 'swiftness']) if (yazi.includes(t)) return t
  return null
}
const iksirBul = (bot, ad, tur) => bot.inventory.items().find((it) => it.name === ad && iksirTuru(it) === tur)

const YEMEK = /^(cooked_beef|cooked_porkchop|cooked_mutton|cooked_chicken|cooked_salmon|cooked_cod|bread|baked_potato|apple|carrot|cooked_rabbit|pumpkin_pie|golden_carrot)$/

function etkiVar(bot, ad) {
  const ef = bot.registry.effectsByName && (bot.registry.effectsByName[ad] || bot.registry.effectsByName[ad[0].toUpperCase() + ad.slice(1)])
  return Boolean(ef && bot.entity.effects && bot.entity.effects[ef.id])
}

// Rakip kalkanla korunuyor mu? (elinde kalkan var ve bir eşyayı kullanıyor)
function kalkanda(e) {
  const bayrak = e.metadata && e.metadata[8]
  const kullaniyor = typeof bayrak === 'number' && (bayrak & 1)
  const eq = e.equipment || []
  return Boolean(kullaniyor && [eq[0], eq[1]].some((i) => i && i.name === 'shield'))
}

// Tek dövüş. Dönen: { kazandi: true | false | null (berabere/yarım), vurdu, yedi, stil }
// secenek: { iptal: () => bool, sureMs }
function dovus(bot, hedef, secenek = {}) {
  let stil = stilSec()
  const ogrAyar = ogren.ayar(bot, hedef.username) // bu rakip hakkında öğrendiklerim
  if (ogrAyar.yan || ogrAyar.mesafeEk) stil = { ...stil, yan: stil.yan || Boolean(ogrAyar.yan), mesafe: stil.mesafe + (ogrAyar.mesafeEk || 0) }
  const sureMs = secenek.sureMs || 120000
  const iptal = secenek.iptal || (() => false)
  const ogrenme = oku().secim
  const say = (ad) => bot.inventory.items().filter((it) => it.name === ad).reduce((t, it) => t + it.count, 0)
  const secimler = {}
  // sol el: ikisi de varsa öğrenerek seç, biri varsa o
  const kalkanVar = say('shield') > 0 || (bot.inventory.slots[45] && bot.inventory.slots[45].name === 'shield')
  const totemVar = say('totem_of_undying') > 0 || (bot.inventory.slots[45] && bot.inventory.slots[45].name === 'totem_of_undying')
  let sol = null
  if (kalkanVar && totemVar) sol = secimler.sol = sec(ogrenme.sol || {}, ESYA_SECIM.sol)
  else sol = kalkanVar ? 'kalkan' : totemVar ? 'totem' : null
  if (totemVar && kristal.kitVar(bot)) { sol = 'totem'; delete secimler.sol } // kristal dövüşünde sol el hep totem
  // uzaktan: yay/arbalet ve ok varsa öğrenerek seç
  const yayVar = (say('bow') || say('crossbow')) && (say('arrow') || say('spectral_arrow') || say('tipped_arrow'))
  let menzil = yayVar ? (secimler.menzil = sec(ogrenme.menzil || {}, ESYA_SECIM.menzil)) : 'yaklas'
  if (ogrAyar.yaklas && menzil === 'yay') { menzil = 'yaklas'; delete secimler.menzil }
  if (ogrAyar.totem && totemVar) { sol = 'totem'; delete secimler.sol }

  return new Promise((coz) => {
    let tik = 0
    let sonVurus = -100
    let ziplama = -100
    let wtap = -100
    let sonAtis = -100
    let sonIyilesme = -100
    let yanYon = Math.random() < 0.5 ? 1 : -1
    let yanSayac = 0
    let mesgul = false // iyileşiyor, ok atıyor, eşya değiştiriyor
    let yakin = false
    let kalkanKalkik = false
    let gucDenendi = 0
    let vurdu = 0
    let yedi = 0
    let bitti = false
    let onceki = null
    let hiz = { x: 0, y: 0, z: 0 }
    let kayipBasla = 0 // rakibi kaybettiği an (0 = görüyor)
    let sonGorulen = null
    let aramada = false
    const basla = Date.now()
    const durum2 = pvp2.yeniDurum()
    const durumK = kristal.yeniDurum()
    const durumO = ogren.basla(bot, hedef)
    silahAl(bot)

    const kalkanIndir = () => { if (kalkanKalkik) { bot.deactivateItem(); kalkanKalkik = false } }
    const bitir = (kazandi) => {
      if (bitti) return
      bitti = true
      bot.removeListener('physicsTick', adim)
      bot.removeListener('entityHurt', yaralandi)
      bot.removeListener('entityDead', oldu)
      bot.removeListener('death', ben)
      kalkanIndir()
      bot.clearControlStates()
      try { bot.pathfinder.setGoal(null) } catch (e) { /* önemsiz */ }
      if (kazandi !== null) kaydet(stil.ad, secimler, kazandi, vurdu, yedi)
      ogren.bitir(bot, durumO, kazandi)
      coz({ kazandi, vurdu, yedi, stil: stil.ad + (sol ? ', ' + sol : '') + (yayVar ? ', ' + (menzil === 'yay' ? 'ok' : 'yaklaş') : '') })
    }
    const yaralandi = (e) => {
      if (e === bot.entity) yedi++
      else if (e.id === hedef.id) vurdu++
    }
    const oldu = (e) => { if (e.id === hedef.id) bitir(true) }
    const ben = () => bitir(false)

    // Bir iş yap (iksir, ok, eşya değiştirme); bitince silahı geri al
    const is = (fn) => {
      mesgul = true
      kalkanIndir()
      bot.clearControlStates()
      Promise.resolve().then(fn).catch(() => {}).finally(async () => {
        if (!bitti) await silahAl(bot)
        mesgul = false
      })
    }

    // Sol el: seçilen eşya elde değilse takılacak eşya (totem patlayınca yenisi), yoksa null
    function solEsyasi() {
      const istenen = sol === 'kalkan' ? 'shield' : sol === 'totem' ? 'totem_of_undying' : null
      if (!istenen) return null
      const simdi = bot.inventory.slots[45]
      if (simdi && simdi.name === istenen) return null
      const esya = bot.inventory.items().find((it) => it.name === istenen)
      if (!esya && sol === 'totem' && say('shield')) sol = 'kalkan' // totem bitti: kalkana geç
      return esya || null
    }

    // İyileşmek için ne var? Önce fırlatılan can iksiri, sonra içilen, altın elma, yenilenme, yemek
    function iyilesmeEsyasi() {
      const fiv = iksirBul(bot, 'splash_potion', 'healing')
      if (fiv) return { esya: fiv, firlat: true }
      const esya = [
        iksirBul(bot, 'potion', 'healing'),
        bot.inventory.items().find((it) => it.name === 'enchanted_golden_apple' || it.name === 'golden_apple'),
        !etkiVar(bot, 'regeneration') && iksirBul(bot, 'potion', 'regeneration'),
        bot.food < 20 && bot.inventory.items().find((it) => YEMEK.test(it.name)),
      ].find(Boolean)
      return esya ? { esya, firlat: false } : null
    }
    async function iyiles(s) {
      await bot.equip(s.esya, 'hand')
      if (s.firlat) {
        await bot.look(bot.entity.yaw, -Math.PI / 2, true)
        await bot.waitForTicks(2)
        bot.activateItem()
        await bot.waitForTicks(3)
        return
      }
      bot.setControlState('back', true)
      await bot.consume()
      bot.setControlState('back', false)
    }

    async function okAt(e) {
      const yay = bot.inventory.items().find((it) => it.name === 'bow') || bot.inventory.items().find((it) => it.name === 'crossbow')
      if (!yay) return
      await bot.equip(yay, 'hand')
      const nisan = async () => {
        const g = bot.entities[e.id]
        if (!g) return
        const d = bot.entity.position.distanceTo(g.position)
        const t = d / 3 // ok tik başına ~3 blok gider
        // hareket ediyorsa önüne, uzaksa biraz yukarı (ok düşer)
        await bot.lookAt(g.position.offset(hiz.x * t, (g.height || 1.8) * 0.6 + 0.003 * d * d, hiz.z * t), true)
      }
      if (yay.name === 'bow') {
        bot.activateItem()
        for (let i = 0; i < 21 && !bitti; i++) { await nisan(); await bot.waitForTicks(1) }
        await nisan()
        bot.deactivateItem()
      } else {
        const dolu = (it) => { const c = it.componentMap && it.componentMap.get('charged_projectiles'); return Boolean(c && JSON.stringify(c.data || '').length > 4) }
        if (!dolu(bot.heldItem)) {
          bot.activateItem()
          for (let i = 0; i < 27 && !bitti; i++) { await nisan(); await bot.waitForTicks(1) }
          bot.deactivateItem()
          await bot.waitForTicks(2)
        }
        await nisan()
        await bot.waitForTicks(1)
        bot.activateItem()
        await bot.waitForTicks(2)
      }
      sonAtis = tik
    }

    async function baltayaVur(e) {
      const balta = enIyi(bot, '_axe')
      await bot.equip(balta, 'hand')
      const g = bot.entities[e.id]
      if (g && bot.entity.position.distanceTo(g.position) <= 3.4) {
        await bot.lookAt(g.position.offset(0, (g.height || 1.8) * 0.85, 0), true)
        bot.attack(g)
        sonVurus = tik
      }
      await bot.waitForTicks(2)
    }

    function adim() {
      if (bitti) return
      tik++
      if (iptal()) return bitir(null)
      // Süre doldu, kimse ölmedi: daha çok vuran kazanmış sayılır (eşitse berabere, kaydedilmez)
      if (Date.now() - basla > sureMs) return bitir(vurdu === yedi ? null : vurdu > yedi)
      let e = bot.entities[hedef.id]
      if ((!e || !e.isValid) && hedef.username && bot.players[hedef.username]) e = bot.players[hedef.username].entity
      // Gözden kayboldu ya da çok uzak (ör. inciyle kaçtıktan sonra): iyileş, son gördüğü yere git, 30 sn'de bulamazsa bitir
      if (!e || !e.isValid || bot.entity.position.distanceTo(e.position) > 40) {
        if (!kayipBasla) { kayipBasla = Date.now(); kalkanIndir(); bot.clearControlStates() }
        if (Date.now() - kayipBasla > 30000) return bitir(null)
        if (mesgul) return
        if (bot.health <= 16 && tik - sonIyilesme > 30) {
          const s = iyilesmeEsyasi()
          if (s) { sonIyilesme = tik; return is(() => iyiles(s)) }
        }
        if (sonGorulen && !aramada) {
          aramada = true
          yakin = false
          bot.pathfinder.setGoal(new goals.GoalNear(sonGorulen.x, sonGorulen.y, sonGorulen.z, 2))
        }
        return
      }
      if (kayipBasla) { kayipBasla = 0; aramada = false; try { bot.pathfinder.setGoal(null) } catch (er) { /* önemsiz */ } }
      sonGorulen = e.position.clone()
      if (onceki) hiz = { x: e.position.x - onceki.x, y: e.position.y - onceki.y, z: e.position.z - onceki.z }
      onceki = e.position.clone()
      if (mesgul) return
      const d = bot.entity.position.distanceTo(e.position)
      ogren.gozlem(durumO, e, d, kalkanda(e))

      // PvP 2: su kovası clutch, ender incisi, olta
      const h2 = pvp2.hamle(bot, e, d, durum2, { tik, hiz, kac: stil.kac, iyilesebilir: Boolean(iyilesmeEsyasi()), inciErken: Boolean(ogrAyar.inciErken) })
      if (h2) return is(h2)
      const hk = kristal.hamle(bot, e, d, durumK, { tik })
      if (hk) return is(hk)

      if (tik % 10 === 1 && sol) {
        const takilacak = solEsyasi()
        if (takilacak) return is(() => bot.equip(takilacak, 'off-hand'))
      }

      // Canı azsa iyileş
      if (bot.health <= stil.kac && tik - sonIyilesme > 30) {
        const s = iyilesmeEsyasi()
        if (s) { sonIyilesme = tik; return is(() => iyiles(s)) }
      }
      // Dövüş başında güç ve hız iksiri (etkisi yoksa)
      if (gucDenendi < 2 && d < 16) {
        const [tur, etki] = gucDenendi === 0 ? ['strength', 'strength'] : ['swiftness', 'speed']
        gucDenendi++
        const iksir = iksirBul(bot, 'potion', tur)
        if (iksir && !etkiVar(bot, etki)) return is(async () => { await bot.equip(iksir, 'hand'); await bot.consume() })
      }

      bot.lookAt(e.position.offset(0, (e.height || 1.8) * 0.85, 0), true)

      // Uzaktaki rakibe ok
      if (menzil === 'yay' && d >= 7 && d <= 35 && tik - sonAtis > 5) {
        const ok = bot.inventory.items().some((it) => /arrow$/.test(it.name))
        if (ok) return is(() => okAt(e))
      }

      // Uzaktaysa yol bularak yaklaş, yakındaysa kendisi hareket etsin
      if (d > 6) {
        kalkanIndir()
        if (yakin || !bot.pathfinder.goal) {
          yakin = false
          bot.clearControlStates()
          bot.pathfinder.setGoal(new goals.GoalFollow(e, 2), true)
        }
        return
      }
      if (!yakin) { yakin = true; bot.pathfinder.setGoal(null) }

      bot.setControlState('forward', d > stil.mesafe)
      bot.setControlState('back', d < stil.mesafe - 1)
      if (tik - wtap > 2) bot.setControlState('sprint', d > stil.mesafe && !kalkanKalkik)
      if (stil.yan) {
        if (++yanSayac > 12 + Math.floor(Math.random() * 12)) { yanYon = -yanYon; yanSayac = 0 }
        bot.setControlState('left', yanYon > 0)
        bot.setControlState('right', yanYon < 0)
      }

      const bekleme = beklemeTik(bot)
      const hazir = tik - sonVurus >= bekleme

      // Rakip kalkanla korunuyorsa baltayla kalkanını kır
      if (d <= 3.3 && hazir && kalkanda(e) && enIyi(bot, '_axe')) return is(() => baltayaVur(e))

      // Kendi kalkanı: vuruş beklerken kaldır, vurmadan önce indir
      const solda = bot.inventory.slots[45]
      if (sol === 'kalkan' && solda && solda.name === 'shield' && d < 4.5 && tik - sonVurus < bekleme - 4) {
        if (!kalkanKalkik) { bot.activateItem(true); kalkanKalkik = true }
        return
      }
      kalkanIndir()

      if (d <= 3.3 && hazir) {
        if (stil.kritik && bot.entity.onGround && tik - ziplama > 12) {
          bot.setControlState('jump', true)
          ziplama = tik
          return
        }
        const dusuyor = !bot.entity.onGround && bot.entity.velocity.y < -0.05
        if (!stil.kritik || dusuyor || tik - ziplama > 10) {
          bot.attack(e)
          sonVurus = tik
          if (stil.wtap) { bot.setControlState('sprint', false); wtap = tik }
        }
      }
      if (tik - ziplama > 2) bot.setControlState('jump', false)
    }

    bot.on('physicsTick', adim)
    bot.on('entityHurt', yaralandi)
    bot.on('entityDead', oldu)
    bot.on('death', ben)
  })
}

module.exports = { dovus, ozet, unut, STILLER }
