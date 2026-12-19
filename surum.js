// surum.js — Lite / Pro / Ultra kapıları.
// Sürüm MCBOT_SURUM ortam değişkeninden gelir (web sunucusu her kullanıcının botunu kendi sürümüyle başlatır).
// Değişken yoksa (bilgisayarda "node bot.js" ile geliştirme) her şey açıktır.
// Bir komutun hangi sürümde olduğunu değiştirmek için sadece GEREK listesini düzenle.

const SEVIYE = { lite: 1, pro: 2, ultra: 3 }
const ADI = { 1: 'Lite', 2: 'Pro', 3: 'Ultra' }

// Listede olmayan komutlar Lite'ta (ücretsiz) açıktır.
const GEREK = {
  // Pro
  '!gelis2': 'pro', // elmas set
  '!sematik': 'pro', '!devam': 'pro',
  '!tarla': 'pro',
  '!depo': 'pro', '!bul': 'pro',
  '!iksir': 'pro', '!buyu': 'pro',
  '!antrenman': 'pro',
  '!makro': 'pro', '!takim': 'pro', '!tamir': 'pro', '!shulker': 'pro', '!ticaret': 'pro', '!firin': 'pro',
  // Ultra
  '!portal': 'ultra', '!netherite': 'ultra', '!kalinti': 'ultra',
  '!end': 'ultra', '!trial': 'ultra', '!ogren': 'ultra', '!kosul': 'ultra',
}

function simdiki() {
  const s = String(process.env.MCBOT_SURUM || '').toLowerCase()
  return SEVIYE[s] || SEVIYE.lite // Lite sürüm: değişken yoksa Lite
}

// Komut bu sürümde yoksa kullanıcıya söylenecek mesaj, varsa null
function engel(komut) {
  const gerek = GEREK[komut]
  if (!gerek || simdiki() >= SEVIYE[gerek]) return null
  return `${komut} komutu ${ADI[SEVIYE[gerek]]} sürümde var. Pro/Ultra web panelinde: voidtraveler966y.github.io/mcbotwebsite/panel.html`
}

module.exports = { engel, simdiki, GEREK, SEVIYE }
