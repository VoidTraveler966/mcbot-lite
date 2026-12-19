const mineflayer = require('mineflayer')
const { Vec3 } = require('vec3')
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder')
const { gelisimKur } = require('./gelisim')
const gelisim2Kur = null // Lite sürümde yok (Pro/Ultra web panelinde)
const { komutlarKur } = require('./komutlar')
const { evKur } = require('./ev')
const { koyluKur } = require('./koylu')
const harita = require('./harita')
const kopya = require('./kopya')
const pvp = require('./pvp')
const lan = require('./lan')
const guncelleme = require('./guncelleme')
const evler = require('./evler')
const binek = require('./binek')
const sematik = null // Lite sürümde yok (Pro/Ultra web panelinde)
const tarla = null // Lite sürümde yok (Pro/Ultra web panelinde)
const portal = null // Lite sürümde yok (Pro/Ultra web panelinde)
const netherite = null // Lite sürümde yok (Pro/Ultra web panelinde)
const kalinti = null // Lite sürümde yok (Pro/Ultra web panelinde)
const depo = null // Lite sürümde yok (Pro/Ultra web panelinde)
const buyu = null // Lite sürümde yok (Pro/Ultra web panelinde)
const iksir = null // Lite sürümde yok (Pro/Ultra web panelinde)
const ogren = null // Lite sürümde yok (Pro/Ultra web panelinde)
const end = null // Lite sürümde yok (Pro/Ultra web panelinde)
const trial = null // Lite sürümde yok (Pro/Ultra web panelinde)
const makro = null // Lite sürümde yok (Pro/Ultra web panelinde)
const takim = null // Lite sürümde yok (Pro/Ultra web panelinde)
const tehlike = require('./tehlike')
const tamirci = null // Lite sürümde yok (Pro/Ultra web panelinde)
const shulker = null // Lite sürümde yok (Pro/Ultra web panelinde)
const kosul = null // Lite sürümde yok (Pro/Ultra web panelinde)
const surum = require('./surum') // Lite/Pro/Ultra kapıları
const turkce = require('./turkce') // eşya adları Türkçe (panelde)
const ayarlar = require('./ayarlar')
const { panelBaslat } = require('./panel')
const util = require('util')

// Sunucu adresi, port, bot adı, sürüm, giriş türü ve sahipler ayarlar.json dosyasında.
// En kolayı kontrol panelinden değiştirmek: bot çalışırken http://localhost:3000
// (uygulama olarak çalışınca panel kendi penceresinde açılır). İlk açılışta panel kurulum sorar.
// Sahip olmayanlar sadece !yardimet yazabilir (bota eşya yapıp vermek için).

// Terminale yazılan her satırı panelde göstermek için son 300 satırı sakla
const LOGLAR = []
const asilLog = console.log
console.log = (...parcalar) => {
  // Kütüphanelerin bastığı ham hata yığınları sadece terminale gitsin; panelde Türkçe hali görünür
  if (parcalar[0] instanceof Error) return asilLog(...parcalar)
  const saat = new Date().toLocaleTimeString('tr-TR')
  const satir = util.format(...parcalar)
  LOGLAR.push(saat + '  ' + satir)
  if (LOGLAR.length > 300) LOGLAR.shift()
  asilLog(...parcalar)
}

const TEKRAR_BAGLANMA_SN = 15

// Komutlar (Türkçe harfle de yazılabilir: !göm, !eğil, !yardım ...):
//   !yardim           -> komut listesini yazar
//   !gom              -> kaz ve üstünü kapat (kopyalar da gömülür; !gom isim -> sadece o bot)
//   !egil / !kalk     -> eğil / ayağa kalk
//   !git x y z        -> o koordinata yürü (y'siz hali: !git x z)
//   !gel              -> komutu yazanın yanına gel
//   !takip            -> komutu yazanı takip et (!dur diyene kadar)
//   !takip isim       -> o oyuncuyu takip et
//   !koru [isim]      -> seni (ya da o oyuncuyu) korur: yanından ayrılmaz, 10 blok içine gelen
//                        canavarlara saldırır (enderman, domuz adam gibi tarafsızlara dokunmaz). !koru kapat / !dur bırakır
//   !vur isim         -> o oyuncuya elindekiyle vur (isim yoksa en yakın yaratığa)
//   !yumruk isim      -> aynısı; envanterde kılıç varsa en iyisini alıp onla, yoksa yumrukla
//   !dur              -> ne yapıyorsa bıraksın
//   !konum            -> koordinatlarını söyle
//   !spawn / !yatak   -> en yakın yatağa gidip sağ tıklar, doğma noktası orası olur
//   !yaz mesaj        -> bot o mesajı sohbete yazar (sadece sahipler)
//   !durum            -> can ve açlık bilgisini söyle
//   !gelis            -> kendi kendine gelişsin: odun, taş, kömür, demir...
//                        sonunda full demir zırh + demir kazma/balta/kılıç
//   !gelis2           -> demir set tamamsa elmas set için çalışsın (derine iner, elmas arar)
//   !envanter         -> üstünde ne var söylesin
//   !yardimet         -> bot demir set için yardım isteyince yaz: yanına gelir,
//                        demir külçe ve çubuk atar, yaptığın eşyaları geri alır
//   !ver [isim] eşya [adet|hepsi] -> eşyayı sana (ya da o oyuncuya) atar. Örnek: !ver demir 10
//   !sandik           -> en yakın sandığa gereksiz eşyaları koyar (alet, zırh, yemek, meşale kalır)
//   !sandik hepsi     -> aletler ve zırh dışında her şeyi koyar;  !sandik eşya -> sadece o eşyayı
//   !topla malzeme [adet] -> odun, tas, komur, demir, bakir, altin, toprak, kum, cakil (varsayılan 16)
//   !yap eşya [adet]  -> üretir (gerekirse çalışma masası koyar). Örnek: !yap mesale 8, !yap tas kazma
//   !uyu              -> gece ise en yakın yatağa gidip uyur;  !uyu oto -> her gece kendisi uyusun (aç/kapa)
//   !ev               -> yakındaki düz bir yere kendine 5x5 taş ev yapar (taş ve odunu kendisi toplar;
//                        kapı, masa, meşale için !yardimet ile yardım ister)
//   !koylu            -> klasik 5x5 köylü evi yapar: taş taban ve köşeler, tahta duvar, kütük kuşak,
//                        çitli düz çatı, cam pencere; içinde masa, sandık, yatak, meşale.
//                        Yatak için koyundan yün toplar (makas varsa kırkar, yoksa keser). !ev koylu da olur
//   !eve git [koylu|tas] -> en yakın evine yürür, içeri girer; gece ise evdeki yatakta uyur
//   !esyalarim        -> öldüğü yere gidip düşen eşyalarını toplar, zırhını giyer (eşyalar 5 dk'da kaybolur)
//   !balik [adet]     -> yakındaki suda oltayla balık tutar (olta yoksa birinin vermesi gerekir)
//   !kaydet ad / !git ad / !noktalar / !sil ad -> kayıtlı noktalar (sunucuya göre ayrı saklanır)
//   !sessiz           -> cevapları sohbete değil komutu yazana fısıldar (aç/kapa)
//   Kısa komutlar: !g gel, !t takip, !k koru, !d dur, !s durum, !eg eve git, !ey esyalarim, !b balik ...
//   Yanlış yazılan komuta en yakın komutu önerir (!gle -> "!gel mi demek istedin?").
//   Kendiliğinden: acıkınca yer (iş yaparken açlık 6'nın altına inince), daha iyi zırh alınca giyer.
//   !sematik yap ad [x y z] -> panelden yüklenen şematiği (.litematic/.schem/.schematic) sandıktaki malzemeyle kurar.
//                        Koordinat yoksa baktığın bloğun üstüne kurar. Önce: !sematik sandik (sandığa bakarak)
//                        Malzeme eksikse söyler ve bekler; sandığı doldurup !devam yaz (!devam eksik -> olanla devam).
//                        !sematik liste / malzeme ad / iptal  (bkz. sematik.js)
//   !kopya [adet]     -> 1-5 AFK kopya bot açar (sadece !gom'a tepki verirler); !kopya kapat -> çıkarır.
//                        Sunucuda sahip kalmayınca kopyalar kendiliğinden çıkar (bkz. kopya.js)
// Hem genel sohbetten hem de /msg ile yazılanlar çalışır.

const YARDIM = [
  '!gom [isim], !egil, !kalk, !git x y z, !git x z, !kopya [adet|kapat]',
  '!yaz mesaj, !spawn, !gel, !takip [isim], !koru [isim|kapat], !vur [isim], !yumruk [isim], !dur, !konum, !durum',
  '!gelis (demir set), !gelis2 (elmas set), !envanter, !yardimet',
  '!ver [isim] esya [adet], !sandik [hepsi|esya], !topla odun 32, !yap mesale 8, !uyu, !uyu oto, !ev, !ev koylu',
  '!eve git [koylu|tas], !esyalarim (ölünce eşyalarını toplar), !balik [adet]',
  '!kaydet ad, !git ad, !noktalar, !sil ad, !sessiz (cevapları fısıldar)',
  '!sematik sandik, !sematik yap ad [x y z], !sematik liste, !sematik malzeme ad, !devam, !sematik iptal',
  '!pvp isim (öğrenen dövüş), !antrenman [tur] (kopyasıyla dövüşüp öğrenir), !antrenman sonuc, !antrenman unut',
  '!portal (Nether portalı kurar), !portal gir, !netherite (elmas seti netherite yapar), !kalinti [adet] [netherite] (Nether\'de antik kalıntı kazar)',
  '!depo duzenle, !depo tara, !bul elmas, !buyu keskinlik 5 kilic, !iksir guc 2 [uzun] [firlatma]',
  '!ogren isim (rakip profili), !ogren unut isim, !end (ejderha savaşı, deneme), !trial [kasa] (deneme odası)',
  'Kısa: !g gel, !t takip, !k koru, !d dur, !s durum, !eg eve git, !ey esyalarim, !b balik, !sm sematik',
  '!makro ekle ad !k1; !k2, !makro ad [tekrar], !tamir [durum|eldeki], !shulker doldur|bosalt|al esya',
  '!takim ekle Bot, !takim hepsi !komut, !takim gel, !tehlike ac|kapat, !kosul ekle can<8 => !komut',
  '!ticaret (köylü takasları), !ticaret numara [kez], !ticaret sat (zümrüt toplar), !ticaret al esya [adet]',
  '!firin [esya] [adet] (fırınlarda eritir), !at git x z, !tekne git x z [kal], !in (inder)',
]

const YARDIM_KATEGORI = {
  temel: [YARDIM[1], '!gom [isim], !egil, !kalk, !kopya [adet|kapat], !sessiz (cevapları fısıldar)'],
  hareket: ['!git x y z, !git x z, !gel, !takip [isim], !spawn', '!kaydet ad, !git ad, !noktalar, !sil ad, !eve git [koylu|tas]'],
  is: [YARDIM[2], '!ver [isim] esya [adet], !sandik [hepsi|esya], !topla odun 32, !yap mesale 8', '!uyu, !uyu oto, !ev, !ev koylu, !esyalarim, !balik [adet]'],
  pvp: [YARDIM[7], '!ogren isim (rakip profili), !ogren unut isim'],
  nether: [YARDIM[8], '!end (ejderha savaşı, deneme), !trial [kasa] (deneme odası)'],
  depo: [YARDIM[9]],
  sematik: [YARDIM[6]],
  kisa: [YARDIM[11]],
  arac: [YARDIM[12], YARDIM[13], YARDIM[14], YARDIM[15]],
}

// !yardim komut -> o komutun kısa açıklaması (anahtar: ! işaretsiz, Türkçe harfsiz komut adı)
const YARDIM_AYRINTI = {
  makro: '!makro: komutları isimle kaydedip sırayla yapar. !makro ekle odun !topla odun 32; !ver odun 32 -> !makro odun [tekrar]. !makro liste/goster/sil/dur.',
  takim: '!takim: aynı sahibin botları birlikte çalışır. Her bota diğerini ekle (!takim ekle BotAdi), sonra !takim hepsi !komut ya da !takim gel.',
  tehlike: '!tehlike: PvP dışında canı azalınca totemi sol ele alır, yaratık gelince kalkan kaldırır. !tehlike ac / kapat.',
  tamir: '!tamir: yakındaki örste %70 altı zırh/aletleri malzemeyle tamir eder (XP harcar). !tamir durum, !tamir eldeki.',
  shulker: '!shulker doldur [esya]: eşyaları shulker kutusuna koyar. !shulker bosalt. !shulker al esya [adet]: kutulardan o eşyayı bulur.',
  kosul: '!kosul: kural kurar. !kosul ekle can<8 => !eve git. Koşullar: can, aclik, seviye, gece, gunduz, mob, oyuncu Ad, esya ad<5, envanter dolu (ve ile birleşir). !kosul liste/sil no/ac/kapat.',
  yardim: '!yardim: komut listesini yazar. !yardim komut -> o komutun ne yaptığını anlatır (ör. !yardim koru).',
  gom: '!gom: bot olduğu yeri kazıp içine girer ve üstünü kapatır. Kopyalar da gömülür. !gom Ad_K2 / !gom k2 / !gom 2 -> sadece o bot.',
  egil: '!egil: bot eğilir. !kalk yazınca kalkar.',
  kalk: '!kalk: eğilen bot ayağa kalkar.',
  git: '!git x y z: o koordinata yürür. Yüksekliği bilmiyorsan !git x z de olur.',
  gel: '!gel: komutu yazanın yanına gelir.',
  takip: '!takip: seni takip eder, !dur diyene kadar. !takip isim -> o oyuncuyu takip eder.',
  koru: '!koru: seni takip eder, 10 blok içine gelen canavarlara saldırır, acıkınca yer. !koru isim -> o oyuncuyu korur. !koru kapat ya da !dur bırakır.',
  vur: '!vur isim: o oyuncuya elindekiyle vurur. İsim yoksa en yakın yaratığa vurur. !dur bırakır.',
  yumruk: '!yumruk isim: !vur gibi, ama envanterde kılıç varsa en iyisini eline alır.',
  dur: '!dur: ne yapıyorsa (iş, takip, koruma, saldırı) bırakır.',
  konum: '!konum: koordinatlarını söyler.',
  durum: '!durum: canını, açlığını ve şu an ne yaptığını söyler.',
  spawn: '!spawn (ya da !yatak): en yakın yatağa gidip tıklar, doğma noktası orası olur.',
  yatak: '!yatak: !spawn ile aynı; en yakın yatağı doğma noktası yapar.',
  yaz: '!yaz mesaj: bot o mesajı sohbete yazar.',
  gelis: '!gelis: kendi kendine gelişir: odun, taş, kömür, demir toplar; sonunda full demir zırh ve demir aletler. Demir aletler için !yardimet ile yardım isteyebilir.',
  gelis2: '!gelis2: demir seti tamamsa derine inip elmas arar, elmas set yapmaya çalışır.',
  envanter: '!envanter: üstünde ne olduğunu söyler.',
  yardimet: '!yardimet: bot "Biri bana yardım edebilir mi?" deyince yaz. Yanına gelir, malzemeyi atar; istediği eşyaları yapıp Q ile geri at. Sahip olmayanlar da yazabilir.',
  ver: '!ver [isim] eşya [adet|hepsi]: eşyayı sana (ya da o oyuncuya) atar. Örnek: !ver demir 10',
  sandik: '!sandik: en yakın sandığa gereksiz eşyaları koyar. !sandik hepsi -> alet ve zırh dışında her şeyi; !sandik eşya -> sadece o eşyayı.',
  topla: '!topla malzeme [adet]: odun, tas, komur, demir, bakir, altin, toprak, kum, cakil toplar (adet yazmazsan 16). Örnek: !topla odun 32',
  yap: '!yap eşya [adet]: üretir, gerekirse çalışma masası koyar. Örnek: !yap mesale 8, !yap tas kazma',
  uyu: '!uyu: gece ise en yakın yatakta uyur. !uyu oto -> her gece kendisi uyusun (aç/kapa).',
  ev: '!ev: yakına 5x5 taş ev yapar; taşı ve odunu kendisi toplar, kapı/masa/meşale için !yardimet ile yardım ister. !ev koylu -> köylü evi.',
  koylu: '!ev koylu: klasik köylü evi yapar (taş taban, tahta duvar, kütük kuşak, çitli çatı). Çit, kapı, yatak gibi eşyalar için !yardimet ile yardım ister.',
  eve: '!eve git: en yakın evine yürür, içeri girer, gece ise yatağında uyur. !eve git koylu / !eve git tas -> o evine.',
  esyalarim: '!esyalarim: öldüğü yere gidip yere düşen eşyalarını toplar, zırhını giyer. Eşyalar 5 dakikada kaybolur, çabuk ol.',
  kaydet: '!kaydet ad: bulunduğu yeri o adla kaydeder (ör. !kaydet maden). Sonra !git maden ile oraya gider. Aynı adla tekrar kaydedersen yeri güncellenir.',
  noktalar: '!noktalar: kayıtlı noktaları ve koordinatlarını sayar. Panelde de düğme olarak görünürler.',
  sil: '!sil ad: o kayıtlı noktayı siler.',
  sessiz: '!sessiz: bot sohbete yazmak yerine cevaplarını komutu yazana fısıldar (bir daha yazınca kapanır). Yardım isteği yine herkese yazılır.',
  balik: '!balik [adet]: yakındaki suya gidip oltayla balık tutar (adet yazmazsan 10). Olta yoksa birinin ona olta atması gerekir.',
  sematik: '!sematik: panelden yüklenen şematiği kurar. Önce sandığa bakıp !sematik sandik yaz, malzemeyi o sandığa koy. Sonra !sematik yap ad (baktığın bloğun üstüne) ya da !sematik yap ad x y z. !sematik liste, !sematik malzeme ad, !sematik iptal.',
  devam: '!devam: malzeme bekleyen ya da !dur ile durdurulan şematiğe kaldığı yerden devam eder. !devam eksik -> eksik malzemeyi beklemeden olanla kurar.',
  at: '!at: yakındaki ata biner. !at git x z -> oraya sürer ve iner (sonuna kal yazarsan inmez). !at git ev -> kayıtlı noktaya. At evcil ve eyerli olmalı. Deneme özelliği.',
  tekne: '!tekne: yakındaki tekneye biner (yoksa envanterdekini suya koyar). !tekne git x z -> su üstünden gider, karaya gelince durur. Deneme özelliği.',
  kopya: '!kopya [1-5]: AFK kopya botlar açar (sadece !gom\'a tepki verirler). !kopya kapat -> çıkarır. Sadece offline sunucularda çalışır.',
}
// Bazı yazılışlar aynı komuta gitsin
const YARDIM_ESANLAMLI = { koylu: 'koylu', evegit: 'eve', esyalarimi: 'esyalarim', gom: 'gom', kopyalar: 'kopya',
  sema: 'sematik', sm: 'sematik', g: 'gel', t: 'takip', k: 'koru', d: 'dur', s: 'durum', eg: 'eve', ey: 'esyalarim', b: 'balik', u: 'uyu', nokta: 'noktalar' }

// Panelde "Şu an" satırı için iş adları (komutun ilk bir-iki kelimesine göre)
const IS_ADLARI = {
  '!gelis': 'Demir set (gelişim)', '!gelis2': 'Elmas set', '!ev': 'Taş ev yapıyor', '!ev koylu': 'Köylü evi yapıyor',
  '!koylu': 'Köylü evi yapıyor', '!topla': 'Topluyor', '!yap': 'Üretiyor', '!ver': 'Eşya veriyor',
  '!sandik': 'Sandığa koyuyor', '!uyu': 'Uyumaya gidiyor', '!eve git': 'Eve gidiyor', '!eve': 'Eve gidiyor',
  '!evegit': 'Eve gidiyor', '!esyalarim': 'Eşyalarını topluyor', '!esyalarimi': 'Eşyalarını topluyor',
  '!gom': 'Gömülüyor', '!gel': 'Yanına geliyor', '!git': 'Yolda', '!spawn': 'Doğma noktası ayarlıyor',
  '!yatak': 'Doğma noktası ayarlıyor', '!balik': 'Balık tutuyor', '!pvp': 'Dövüşüyor', '!antrenman': 'Antrenman yapıyor',
  '!sematik yap': 'Şematik kuruyor', '!sematik kur': 'Şematik kuruyor', '!sematik devam': 'Şematik kuruyor',
  '!devam': 'Şematik kuruyor',
  '!tarla': 'Tarlada çalışıyor', '!tarla oto': 'Tarlada çalışıyor', '!tarla simdi': 'Tarlada çalışıyor',
  '!portal': 'Portal kuruyor', '!portal gir': 'Portala giriyor', '!netherite': 'Netherite set yapıyor', '!kalinti': 'Antik kalıntı kazıyor',
  '!depo': 'Depoyu düzenliyor', '!bul': 'Sandıklara bakıyor', '!buyu': 'Büyülüyor', '!iksir': 'İksir yapıyor', '!at': 'At sürüyor', '!tekne': 'Tekneyle gidiyor',
  '!end': 'Ejderhayla savaşıyor', '!trial': 'Deneme odasını temizliyor', '!trial kasa': 'Kasaları açıyor',
}

// Kısa komutlar: sohbette kısası yazılınca uzunu çalışır (!g -> !gel)
const KISALTMA = {
  '!g': '!gel', '!t': '!takip', '!k': '!koru', '!d': '!dur', '!s': '!durum', '!kn': '!konum',
  '!eg': '!eve git', '!ey': '!esyalarim', '!u': '!uyu', '!b': '!balik', '!tp': '!topla',
  '!env': '!envanter', '!inv': '!envanter', '!h': '!yardim', '!help': '!yardim', '!n': '!noktalar',
  '!sm': '!sematik', '!sema': '!sematik', '!schem': '!sematik', '!sematic': '!sematik',
}
// Yazım hatası önerisi için bilinen komutlar
const KOMUT_LISTESI = ['!yardim', '!gom', '!egil', '!kalk', '!git', '!gel', '!takip', '!koru', '!vur', '!yumruk',
  '!dur', '!konum', '!durum', '!spawn', '!yatak', '!yaz', '!gelis', '!gelis2', '!envanter', '!yardimet', '!ver',
  '!sandik', '!topla', '!yap', '!uyu', '!ev', '!koylu', '!eve', '!esyalarim', '!kopya', '!kaydet', '!noktalar',
  '!sil', '!sessiz', '!balik', '!sematik', '!devam', '!pvp', '!antrenman', '!tarla', '!portal', '!netherite', '!kalinti', '!depo', '!bul', '!buyu', '!iksir', '!ogren', '!end', '!trial',
  '!makro', '!takim', '!tehlike', '!tamir', '!shulker', '!kosul', '!ticaret', '!firin', '!at', '!tekne', '!in']
// İki kelime arasındaki harf farkı (eksik, fazla, yanlış ya da yer değiştirmiş harf sayısı)
function harfFarki(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      // yer değiştiren iki harf tek hata sayılır (!gle -> !gel)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}
// Yanlış yazılan komuta en yakın komut (yeterince yakın değilse null: başka eklentilerin komutlarına karışmasın)
function komutOner(yazilan) {
  let enIyi = null
  let enAz = Infinity
  for (const k of KOMUT_LISTESI) {
    if (k[1] !== yazilan[1]) continue // ilk harf genelde doğru yazılır; !home gibi başka komutlara karışmasın
    const f = harfFarki(yazilan, k)
    // eşitlikte daha uzun olanı seç: harf eksik yazmak daha sık (!balk -> !balik, !kalk değil)
    if (f < enAz || (f === enAz && k.length > enIyi.length)) { enAz = f; enIyi = k }
  }
  const sinir = yazilan.length <= 4 ? 1 : 2
  return enAz <= sinir ? enIyi : null
}

// ---------------------------------------------------------------- kayıtlı noktalar
// ayarlar.json'da "noktalar": [{ sunucu, ad, x, y, z, boyut }] (evler gibi sunucuya göre ayrı)
const NOKTA_ADI = /^[a-z0-9_-]{1,20}$/
function noktalar() {
  const a = ayarlar.oku()
  return (Array.isArray(a.noktalar) ? a.noktalar : []).filter((n) => n.sunucu === a.host)
}
function noktaBul(ad) {
  return noktalar().find((n) => n.ad === ad) || null
}
function noktaKaydet(ad, p, boyut) {
  const a = ayarlar.oku()
  const liste = (Array.isArray(a.noktalar) ? a.noktalar : []).filter((n) => !(n.sunucu === a.host && n.ad === ad))
  liste.push({ sunucu: a.host, ad, x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z), boyut: boyut || null })
  ayarlar.yaz({ ...a, noktalar: liste })
}
function noktaSil(ad) {
  const a = ayarlar.oku()
  const liste = Array.isArray(a.noktalar) ? a.noktalar : []
  const kalan = liste.filter((n) => !(n.sunucu === a.host && n.ad === ad))
  if (kalan.length === liste.length) return false
  ayarlar.yaz({ ...a, noktalar: kalan })
  return true
}

// ---------------------------------------------------------------- panel bildirimleri
// Panel her saniye son bildirimleri alır; yenilerini ses ve masaüstü bildirimiyle gösterir.
const BILDIRIMLER = []
let bildirimNo = 0
function bildirimEkle(tur, metin) {
  BILDIRIMLER.push({ no: ++bildirimNo, tur, metin, zaman: Date.now() })
  if (BILDIRIMLER.length > 30) BILDIRIMLER.shift()
  console.log(`[Bildirim] ${metin}`)
}

let otoUyku = false // !uyu oto: her gece kendiliğinden yatağa gitsin (yeniden bağlanınca da kalır)

// Yürürken (pathfinder) asla kırmasın: oyuncuların yapıları zarar görmesin
const KIRMA_YASAK = (isim) =>
  isim.endsWith('_planks') || isim.endsWith('_door') || isim.endsWith('_bed') ||
  isim.endsWith('glass') || isim.endsWith('glass_pane') || isim.endsWith('_stairs') ||
  isim.endsWith('_slab') || isim.endsWith('_fence') || isim.endsWith('_wool') ||
  ['bricks', 'chest', 'barrel', 'crafting_table', 'furnace', 'bookshelf', 'torch'].includes(isim)

// "!Göm" -> "!gom": büyük/küçük harf ve Türkçe karakter farkını ortadan kaldırır
function sadelestir(metin) {
  return metin
    .toLocaleLowerCase('tr')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
}

// Port yazılmadıysa sunucunun portunu adresinden bul (SRV kaydı).
// Önce bilgisayarın kendi DNS'i, olmazsa Cloudflare ve Google DNS denenir.
async function portBul(host) {
  const { Resolver } = require('dns').promises
  for (const sunucular of [null, ['1.1.1.1', '8.8.8.8']]) {
    try {
      const cozucu = new Resolver({ timeout: 4000, tries: 2 })
      if (sunucular) cozucu.setServers(sunucular)
      const kayitlar = await cozucu.resolveSrv('_minecraft._tcp.' + host)
      if (kayitlar.length) return { host: kayitlar[0].name, port: kayitlar[0].port }
    } catch (e) {
      console.log(`Port aranırken hata (${sunucular ? 'Cloudflare/Google DNS' : 'bilgisayarın DNS\'i'}):`, e.code || e.message)
    }
  }
  return null
}

// ------------------------------------------------------------------ başlat / durdur
// Panelden botu başlatıp durdurabilmek ve ayar değişince yeniden bağlamak için
let aktifBot = null // şu an bağlı (ya da bağlanmaya çalışan) bot
let calisiyor = false // durdurulmadıysa true: bağlantı koparsa tekrar dener
let hemenBaglan = false // yeniden bağlan istendi: kopunca beklemeden bağlan
let zamanlayici = null
let durumYazi = 'Kapalı'
let baglanilanSunucu = ''
let baslatiliyor = false
let sonHata = '' // panelde kırmızı kutuda gösterilir; oyuna girince silinir
let msaKod = null // Microsoft girişi için kullanıcının gireceği kod { kod, adres, bitis }
let panelKomut = null // paneldeki komut düğmeleri için: (sahip, metin) => komutu çalıştırır
let etkinlikAl = null // panelde "Şu an": bot ne yapıyor { ad, adim, sayi, toplam, sure }

// Bağlantı hatalarını herkesin anlayacağı Türkçeye çevir
function hataCevir(e) {
  const kod = e && e.code
  const m = String((e && e.message) || e || '')
  if (kod === 'ECONNREFUSED') return 'Sunucu bağlantıyı reddetti. Sunucu kapalı olabilir (Aternos\'ta "Başlat"a bastınız mı?) ya da port yanlış.'
  if (kod === 'ENOTFOUND' || kod === 'EAI_AGAIN') return 'Sunucu adresi bulunamadı. Adresin yazımını ve internet bağlantısını kontrol edin.'
  if (kod === 'ETIMEDOUT' || /timed? ?out/i.test(m)) return 'Sunucu cevap vermedi. Sunucu açık mı, adres ve port doğru mu?'
  if (kod === 'ECONNRESET' || kod === 'EPIPE') return 'Sunucuyla bağlantı koptu.'
  if (/not supported|unsupported|protocol version/i.test(m)) return 'Bu Minecraft sürümü desteklenmiyor. Panelden sürümü düzeltin ya da boş bırakın (otomatik).'
  if (/profile|xbox|msa|authenticat|token/i.test(m)) return 'Microsoft girişi başarısız: ' + m
  return m
}

// Sunucunun "atıldın" mesajı bazen düz yazı, bazen JSON ya da NBT nesnesi: içindeki yazıları topla
function duzMetin(sebep) {
  let veri = sebep
  if (typeof veri === 'string') {
    try { veri = JSON.parse(veri) } catch (e) { return veri }
  }
  const parcalar = []
  const gez = (d, anahtar) => {
    if (typeof d === 'string') {
      if (['text', 'translate', 'value', undefined].includes(anahtar)) parcalar.push(d)
    } else if (Array.isArray(d)) {
      d.forEach((x) => gez(x))
    } else if (d && typeof d === 'object') {
      for (const [k, v] of Object.entries(d)) if (k !== 'type' && k !== 'color') gez(v, k)
    }
  }
  gez(veri)
  return parcalar.join(' ').replace(/\s+/g, ' ').trim() || String(sebep)
}

function atilmaCevir(sebep) {
  const metin = duzMetin(sebep)
  const k = metin.toLowerCase()
  if (k.includes('whitelist') || k.includes('white-list') || k.includes('not_whitelisted')) return 'Sunucunun beyaz listesinde (whitelist) değilsiniz. Sunucu sahibi botu listeye eklemeli.'
  if (k.includes('outdated') || k.includes('incompatible')) return 'Sürüm uyuşmuyor. Panelden sürümü düzeltin ya da boş bırakın (otomatik).'
  if (k.includes('unverified_username') || k.includes('failed to verify') || k.includes('not authenticated') || k.includes('invalid session')) {
    if (ayarlar.oku().tur === 'lan') {
      return 'Bu LAN dünyası gerçek bir Microsoft hesabı istiyor (normal Minecraft LAN dünyaları hesabı doğrular). ' +
        'Ya panelden giriş türünü "Microsoft hesabı" yapıp bot için satın alınmış ayrı bir hesap kullanın, ' +
        'ya da dünyayı açan oyuncu LAN\'ı offline yapan bir mod kullansın (ör. LAN World Plug-n-Play, Custom LAN).'
    }
    return 'Bu sunucu gerçek bir Microsoft hesabı istiyor. Panelden giriş türünü "Microsoft hesabı" yapın.'
  }
  if (k.includes('banned')) return 'Bu sunucudan yasaklanmışsınız: ' + metin
  if (k.includes('duplicate_login') || k.includes('another location')) return 'Aynı isimle başka biri sunucuya girdi.'
  if (k.includes('name_taken') || k.includes('already connected') || k.includes('already online')) return 'Bu isimde bir oyuncu zaten oyunda. Panelden bot adını değiştirin.'
  return 'Sunucu attı: ' + metin
}

function tekrarPlanla() {
  clearTimeout(zamanlayici)
  if (!calisiyor) return
  durumYazi = `Bekliyor, ${TEKRAR_BAGLANMA_SN} sn sonra tekrar denenecek`
  zamanlayici = setTimeout(() => baslat(), TEKRAR_BAGLANMA_SN * 1000)
}

const kontrol = {
  baslat: () => baslat(),
  durdur() {
    calisiyor = false
    clearTimeout(zamanlayici)
    durumYazi = 'Durduruldu'
    kopya.hepsiniKapat('Panelden durduruldu')
    if (aktifBot) aktifBot.quit('Panelden durduruldu')
    console.log('Bot panelden durduruldu.')
  },
  yenidenBaglan() {
    calisiyor = true
    clearTimeout(zamanlayici)
    if (aktifBot) {
      hemenBaglan = true
      aktifBot.quit('Yeniden bağlanılıyor')
    } else {
      baslat()
    }
  },
  calisiyorMu: () => calisiyor,
  haritaAl: () => harita.haritaAl(aktifBot),
  sohbet(metin) {
    if (!aktifBot || !aktifBot.entity) return false
    aktifBot.chat(metin)
    return true
  },
  // Panelden komut: seçilen sahip sohbete yazmış gibi çalışır. Hata varsa açıklamasını döndürür.
  komut(metin, kim) {
    if (!aktifBot || !aktifBot.entity || !panelKomut) return 'Bot şu an oyunda değil.'
    const sahipler = ayarlar.oku().sahipler
    const ad = sahipler.find((s) => s.toLowerCase() === String(kim).toLowerCase()) || sahipler[0]
    if (!ad) return 'Önce panelden bir sahip ekleyin.'
    console.log(`[Panel] ${ad} adına komut: ${metin}`)
    panelKomut(ad, metin).catch((e) => console.log('[Panel] komut hatası:', e.message))
    return null
  },
  durumAl() {
    const b = aktifBot
    const oyunda = Boolean(b && b.entity)
    return {
      durum: durumYazi,
      calisiyor,
      oyunda,
      sonHata,
      surum: guncelleme.surum,
      guncelleme: guncelleme.bilgi(),
      msaKod: msaKod && msaKod.bitis > Date.now() ? msaKod : null,
      sunucu: baglanilanSunucu,
      kopyalar: kopya.liste(),
      is: oyunda && etkinlikAl ? etkinlikAl() : null,
      bildirimler: BILDIRIMLER.slice(-15),
      bot: oyunda ? {
        isim: b.username,
        can: b.health,
        aclik: b.food,
        doygunluk: b.foodSaturation,
        seviye: b.experience ? b.experience.level : 0,
        xpYuzde: b.experience ? b.experience.progress : 0,
        konum: [b.entity.position.x, b.entity.position.y, b.entity.position.z].map(Math.floor),
        oyuncular: Object.keys(b.players).filter((a) => a !== b.username),
        eldekiYuva: 36 + (b.quickBarSlot || 0),
        envanter: envanterListesi(b),
        mcSurum: b.version, // eşya resimleri bu sürümün dosyalarından
      } : null,
      loglar: LOGLAR.slice(-150),
    }
  },
}

// Panel için envanter: zırh (5-8), envanter (9-35), alt bar (36-44), sol el (45)
function envanterListesi(b) {
  const liste = []
  const yuvalar = (b.inventory && b.inventory.slots) || []
  for (let i = 5; i <= 45; i++) {
    const it = yuvalar[i]
    if (!it) continue
    let dayanim = null
    if (it.maxDurability) {
      const kullanilan = it.durabilityUsed || 0
      dayanim = Math.max(0, Math.round(((it.maxDurability - kullanilan) / it.maxDurability) * 100))
    }
    liste.push({ yuva: i, ad: it.name, gorunen: turkce.cevir(b.version, it.name, it.displayName || it.name), adet: it.count, dayanim })
  }
  return liste
}

async function baslat() {
  clearTimeout(zamanlayici)
  const ayar = ayarlar.oku()
  if (!ayar.kurulumTamam || !ayar.host) {
    // İlk açılış: panelden kurulum yapılınca panel botu başlatır
    calisiyor = false
    durumYazi = 'Kurulum bekleniyor'
    return
  }
  calisiyor = true
  if (aktifBot || baslatiliyor) return
  baslatiliyor = true
  try {
    await baglan()
  } catch (e) {
    sonHata = hataCevir(e)
    console.log('Başlatma hatası:', sonHata)
    tekrarPlanla()
  } finally {
    baslatiliyor = false
  }
}

async function baglan() {
  const ayar = ayarlar.oku()
  const secenek = {
    host: ayar.host,
    port: ayar.port || undefined,
    username: ayar.username,
    version: ayar.version || false, // false: sunucunun sürümünü kendisi bulsun
    auth: ayar.giris === 'microsoft' ? 'microsoft' : 'offline',
    profilesFolder: ayarlar.HESAP_KLASORU, // Microsoft girişi bir kere yapılınca burada hatırlanır
    onMsaCode: (d) => {
      msaKod = { kod: d.user_code, adres: d.verification_uri, bitis: Date.now() + (d.expires_in || 900) * 1000 }
      durumYazi = 'Microsoft girişi bekleniyor'
      console.log(`Microsoft girişi: ${d.verification_uri} adresine gidip şu kodu girin: ${d.user_code}`)
    },
  }
  if (ayar.tur === 'lan') {
    // LAN dünyası: port her "LAN'a Aç"ta değişir; güncelini ağdaki duyurulardan al
    lan.dinle()
    let dunya = lan.sec(ayar.host, ayar.lanAd)
    for (let i = 0; !dunya && i < 8 && calisiyor; i++) { // duyurular 1,5 sn'de bir gelir
      durumYazi = 'LAN dünyası aranıyor'
      await new Promise((coz) => setTimeout(coz, 500))
      dunya = lan.sec(ayar.host, ayar.lanAd)
    }
    if (!calisiyor) return
    if (!dunya) {
      sonHata = `LAN dünyası bulunamadı${ayar.lanAd ? ' (' + ayar.lanAd + ')' : ''}. Dünyayı açan oyunda Esc > "LAN'a Aç" deyin; ` +
        'bot bulunca kendiliğinden bağlanır. Bot başka bir bilgisayardaysa ikisi aynı ağda (aynı modem/Wi-Fi) olmalı.'
      console.log(sonHata)
      tekrarPlanla()
      return
    }
    secenek.host = dunya.host
    secenek.port = dunya.port
    if (dunya.host !== ayar.host || dunya.port !== ayar.port) {
      ayarlar.yaz({ ...ayarlar.oku(), host: dunya.host, port: dunya.port }) // panelde güncel adres görünsün
    }
    baglanilanSunucu = `LAN: ${dunya.ad} (${dunya.host}:${dunya.port})`
  } else if (!secenek.port) {
    durumYazi = 'Port aranıyor'
    const bulunan = await portBul(ayar.host)
    if (!calisiyor) return // bu arada panelden durduruldu
    // port aranırken panelden ayar değiştiyse yeni ayarlarla baştan başla
    if (JSON.stringify(ayarlar.oku()) !== JSON.stringify(ayar)) return baglan()
    if (bulunan) {
      secenek.host = bulunan.host
      secenek.port = bulunan.port
      console.log(`Port bulundu: ${bulunan.port}`)
    } else {
      // Port kaydı yok: Minecraft'ın yaptığı gibi standart port 25565'i dene
      secenek.port = 25565
      console.log('Port kaydı yok, standart port 25565 deneniyor')
    }
  }
  if (ayar.tur !== 'lan') baglanilanSunucu = `${ayar.host}${ayar.port ? '' : ' → ' + secenek.host}:${secenek.port}`
  console.log('Bağlanılıyor:', secenek.host + ':' + secenek.port, 'adı:', secenek.username)
  durumYazi = 'Bağlanıyor'
  const bot = mineflayer.createBot(secenek)
  // Laglı sunucuda (ör. Aternos) bot bloğu sunucudan önce "kırdım" sanıp bırakıyordu: kazma süresine %30 pay
  bot.once('login', () => { // eklentiler yüklendikten sonra
    const asilKazmaSuresi = bot.digTime
    if (typeof asilKazmaSuresi === 'function') bot.digTime = (blok) => Math.ceil(asilKazmaSuresi(blok) * 1.3)
  })
  aktifBot = bot
  let mesgul = false // uzun süren bir iş (göm, git, gel) yapıyor mu?
  let durduruldu = false // !dur ile mi kesildi? (o zaman "ulaşamadım" demesin)
  let gelisim = null // !gelis beyni, dünyaya doğunca kurulur
  let gelisim2 = null // !gelis2 beyni (elmas set)
  let komutlar = null // !ver, !sandik, !topla, !yap, !uyu
  let evYapici = null // !ev
  let koyluYapici = null // !koylu
  let sematikYapici = null // !sematik
  let tarlaYapici = null // !tarla (otomatik tarla)
  let calisanIs = '' // ölünce "tekrar denemek için ... yaz" diyebilmek için
  let isDurumu = null // isYap'ın çalıştırdığı iş { ad, komut, adim, sayi, toplam, baslangic, cevap }
  let sonKomut = '' // en son çalıştırılan komut metni (isYap iş adını buradan bulur)
  let sonCanBildirimi = 0
  let olumYeri = null // !esyalarim için: en son nerede öldü { konum, zaman, boyut }

  bot.loadPlugin(pathfinder)

  bot.on('login', () => {
    console.log('Sunucuya girdi')
    durumYazi = 'Giriş yaptı'
    msaKod = null
  })
  bot.on('spawn', () => {
    durumYazi = 'Oyunda'
    sonHata = ''
  })
  // Otomatik giriş: şifre kayıtlıysa sunucuya girince /login yazar. Sunucu /login isterse
  // (ilk 30 saniyede, en fazla 3 kez) yeniden dener. /register yapmaz: hesap önceden kaydedilmiş olmalı.
  let loginSayisi = 0
  let sonLogin = 0
  let ilkDogma = 0
  const loginYaz = () => {
    const sifre = ayarlar.oku().girisSifresi
    if (!sifre || loginSayisi >= 3 || Date.now() - sonLogin < 4000) return
    loginSayisi++
    sonLogin = Date.now()
    bot.chat('/login ' + sifre)
    console.log('Otomatik giriş: /login gönderildi')
  }
  bot.once('spawn', () => {
    ilkDogma = Date.now()
    // Sunucu sahipleri MCBot'u istemiyorsa (MCBot Engelleyici eklentisi) botu bu işaretle tanır
    setTimeout(() => { try { bot.chat('/mcbq7x2k9') } catch (e) { /* önemsiz */ } }, 800)
    setTimeout(loginYaz, 1500)
  })
  // Sohbeti panelde de göster
  bot.on('messagestr', (mesaj, konum) => {
    if (konum !== 'game_info' && mesaj.trim()) console.log('[Sohbet]', mesaj)
    if (ilkDogma && Date.now() - ilkDogma < 30000 && /\/login|giriş yap|giris yap|login/i.test(mesaj) && !/başarı|basari|success|logged in|giriş yapıldı/i.test(mesaj)) {
      setTimeout(loginYaz, 500)
    }
  })
  bot.once('spawn', () => {
    console.log('Dünyada doğdu. Sunucu sürümü:', bot.version)
    kopya.baglantiAyarla({ host: secenek.host, port: secenek.port, version: bot.version })
    const hareket = new Movements(bot)
    for (const blok of bot.registry.blocksArray) {
      if (KIRMA_YASAK(blok.name)) hareket.blocksCantBreak.add(blok.id)
    }
    // Kendi evlerimizin bloklarını asla kırma; kapılardan açarak geç
    hareket.exclusionAreasBreak.push((blok) => (evler.korunuyorMu(blok.position) ? 100 : 0))
    hareket.canOpenDoors = true // çit kapıları için
    evler.kapilardanGec(hareket) // ahşap kapılardan geçebilsin (kapıyı aşağıda yürürken açıyoruz)
    bot.pathfinder.setMovements(hareket)
    bot.pathfinder.thinkTimeout = 10000 // uzun yollar için daha çok düşünsün
    gelisim = gelisimKur(bot, hareket)
    gelisim2 = gelisim2Kur ? gelisim2Kur(bot, gelisim.araclar) : null
    komutlar = komutlarKur(bot, gelisim.araclar)
    evYapici = evKur(bot, gelisim.araclar, komutlar, hareket)
    koyluYapici = koyluKur(bot, gelisim.araclar, komutlar, hareket, evYapici)
    sematikYapici = sematik ? sematik.sematikKur(bot, gelisim.araclar, hareket) : null
    tarlaYapici = tarla ? tarla.tarlaKur(bot, gelisim.araclar, hareket) : null
  })

  // Evimizin içindeyken bir yere gidilecekse önce kapıyı aç
  // (yol bulucunun kendi kapı açması bazı sunucularda takılabiliyor)
  let kapiAciliyor = false
  async function kapiyiAc() {
    if (kapiAciliyor || !bot.entity) return
    const e = evler.icindekiEv(bot.entity.position)
    if (!e) return
    const kapi = bot.blockAt(new Vec3(e.x, e.y, e.z + 2))
    if (!kapi || !kapi.name.endsWith('_door') || kapi.name === 'iron_door') return
    if (String((kapi.getProperties() || {}).open) === 'true') return
    kapiAciliyor = true
    try {
      await bot.lookAt(kapi.position.offset(0.5, 0.5, 0.5), true)
      await bot.activateBlock(kapi)
      await bot.waitForTicks(4)
    } catch (err) {
      console.log('[Ev] Kapıyı açamadım:', err.message)
    } finally {
      kapiAciliyor = false
    }
  }
  evler.kanca.kapiyiAc = kapiyiAc

  // Yürürken yolun üstündeki kapalı ahşap kapıyı, yaklaşınca aç
  let sonYol = []
  let kapiTik = 0
  bot.on('path_update', (sonuc) => { sonYol = (sonuc && sonuc.path) || [] })
  bot.on('goal_reached', () => { sonYol = [] })
  bot.on('physicsTick', () => {
    if (++kapiTik % 4 !== 0 || !sonYol.length || kapiAciliyor || !bot.entity) return
    const ben = bot.entity.position
    for (const n of sonYol) {
      if (Math.abs(n.x - ben.x) > 3 || Math.abs(n.z - ben.z) > 3 || Math.abs(n.y - ben.y) > 2) continue
      const b = bot.blockAt(new Vec3(Math.floor(n.x), Math.floor(n.y), Math.floor(n.z)))
      if (b && evler.GECILIR_KAPI(b.name) && String((b.getProperties() || {}).open) !== 'true') {
        kapiAciliyor = true
        bot.activateBlock(b)
          .catch((err) => console.log('[Ev] Kapıyı açamadım:', err.message))
          .finally(() => { kapiAciliyor = false })
        return
      }
    }
  })

  // Zırh kırılınca (ya da bir yuva boşsa) envanterdeki en iyi yedeği giy
  const ZIRH_PARCA = [['_helmet', 'head', 'Kaskım'], ['_chestplate', 'torso', 'Göğüslüğüm'],
    ['_leggings', 'legs', 'Pantolonum'], ['_boots', 'feet', 'Botum']]
  const MALZEME_SIRA = ['netherite', 'diamond', 'iron', 'chainmail', 'golden', 'leather', 'turtle']
  let zirhGiyiyor = false
  async function zirhKontrol(kirilan) {
    if (zirhGiyiyor || !bot.entity || bot.currentWindow) return
    zirhGiyiyor = true
    try {
      for (const [son, yer, ad] of ZIRH_PARCA) {
        if (bot.inventory.slots[bot.getEquipmentDestSlot(yer)]) continue // zaten giyili
        const yedek = bot.inventory.items()
          .filter((it) => it.name.endsWith(son))
          .sort((a, b) => MALZEME_SIRA.indexOf(a.name.split('_')[0]) - MALZEME_SIRA.indexOf(b.name.split('_')[0]))[0]
        if (!yedek) {
          if (kirilan === yer) duyur(`${ad} kırıldı, yedeğim yok.`)
          continue
        }
        await bot.equip(yedek, yer)
        if (kirilan === yer) duyur(`${ad} kırıldı, yedeğini giydim.`)
      }
    } catch (e) {
      console.log('Zırh giyilemedi:', e.message)
    } finally {
      zirhGiyiyor = false
    }
  }
  // Sessiz modda herkese değil, oyundaki sahiplere fısıldar
  function duyur(m) {
    const a = ayarlar.oku()
    if (!a.sessiz) return bot.chat(m)
    console.log(`[Sessiz] ${m}`)
    for (const s of a.sahipler) {
      const ad = Object.keys(bot.players).find((o) => o.toLowerCase() === s.toLowerCase())
      if (ad) bot.whisper(ad, m)
    }
  }

  // Kendiliğinden giyinme: yerden daha iyi bir zırh alınca hemen giyer
  const zirhDeger = (isim) => {
    const i = MALZEME_SIRA.indexOf(isim.split('_')[0])
    return i === -1 ? 99 : i
  }
  async function zirhIyilestir() {
    if (zirhGiyiyor || !bot.entity || bot.currentWindow || bot.targetDigBlock) return
    zirhGiyiyor = true
    try {
      for (const [son, yer, ad] of ZIRH_PARCA) {
        const enIyi = bot.inventory.items().filter((it) => it.name.endsWith(son))
          .sort((x, y) => zirhDeger(x.name) - zirhDeger(y.name))[0]
        if (!enIyi) continue
        const giyili = bot.inventory.slots[bot.getEquipmentDestSlot(yer)]
        if (giyili && zirhDeger(giyili.name) <= zirhDeger(enIyi.name)) continue
        await bot.equip(enIyi, yer)
        console.log(`[Zırh] Daha iyisini giydim: ${ad.toLowerCase()} -> ${enIyi.name}`)
      }
    } catch (e) {
      console.log('Zırh giyilemedi:', e.message)
    } finally {
      zirhGiyiyor = false
    }
  }

  // Kendiliğinden yeme: boştayken açlık 14'ün, iş yaparken 6'nın altına inince yer.
  // Blok kazarken yemez (kazma yarıda kalmasın); yedikten sonra eline önceki eşyayı geri alır.
  let otoYiyor = false
  let pvpAktif = false // !pvp ya da !antrenman sürüyor (kendi yer, otomatik yeme karışmasın)
  let pvpIptal = false
  async function otoYe() {
    if (otoYiyor || !gelisim || !bot.entity || bot.currentWindow || bot.isSleeping || bot.targetDigBlock) return
    if (koruma || pvpAktif) return // koruma ve dövüş kendi yiyor
    if (bot.food > (mesgul ? 6 : 14)) return
    otoYiyor = true
    const elde = bot.heldItem ? bot.heldItem.name : null
    try {
      await gelisim.araclar.yemekYe()
      if (elde && (!bot.heldItem || bot.heldItem.name !== elde)) {
        const geri = bot.inventory.items().find((it) => it.name === elde)
        if (geri) await bot.equip(geri, 'hand')
      }
    } catch (e) {
      /* yiyemezse sonra tekrar dener */
    } finally {
      otoYiyor = false
    }
  }
  bot.on('health', () => { otoYe() })

  // Envanter bot dünyaya doğunca hazır oluyor; dinleyiciyi o zaman bağla
  bot.once('spawn', () => {
    bot.on('playerCollect', (toplayan, esya) => {
      if (toplayan !== bot.entity) return
      setTimeout(zirhIyilestir, 600)
    })
    bot.inventory.on('updateSlot', (yuva, eski, yeni) => {
      // zırh yuvaları: 5 kask, 6 göğüslük, 7 pantolon, 8 bot
      if (yuva < 5 || yuva > 8 || !eski || yeni) return
      const yer = ['head', 'torso', 'legs', 'feet'][yuva - 5]
      setTimeout(() => zirhKontrol(yer), 500)
    })
  })

  // !vur / !yumruk hedefi
  let saldiriHedef = null
  let saldiriCevap = null

  // !koru: korunan oyuncu { ad, cevap, gorunmuyor, sonCanUyari, yiyor } (yoksa null)
  let koruma = null
  // Korurken bunlara saldırmaz: tarafsızlar (vurulunca herkese saldırırlar) ve baş edilemeyecekler
  const KORU_HARIC = ['enderman', 'zombified_piglin', 'piglin', 'warden', 'ender_dragon', 'wither']
  const KORU_SAHIP_MESAFE = 10 // korunan oyuncuya bu kadar yaklaşan canavara saldırır
  const KORU_KOVALAMA = 16 // canavar korunan oyuncudan bu kadar uzaklaşırsa kovalamayı bırakır

  // En iyi kılıcı (yoksa baltayı) eline al
  async function silahAl() {
    const SIRA = ['netherite', 'diamond', 'iron', 'stone', 'golden', 'wooden']
    const deger = (it) => SIRA.indexOf(it.name.split('_')[0]) + (it.name.endsWith('_axe') ? 10 : 0)
    const silah = bot.inventory.items()
      .filter((it) => it.name.endsWith('_sword') || it.name.endsWith('_axe'))
      .sort((x, y) => deger(x) - deger(y))[0]
    const elde = bot.heldItem
    if (!silah || (elde && elde.name === silah.name)) return
    try { await bot.equip(silah, 'hand') } catch (e) { /* olmazsa elindekiyle vurur */ }
  }

  function korumayiBirak(cevap, mesaj) {
    if (!koruma) return
    koruma = null
    saldiriHedef = null
    bot.pathfinder.setGoal(null)
    if (cevap && mesaj) cevap(mesaj)
  }

  // Yarım saniyede bir: korunan oyuncunun yanında kal, yaklaşan canavara saldır
  function koruAdim() {
    if (!koruma || !bot.entity || mesgul || bot.isSleeping) return
    const sahip = oyuncuyuBul(koruma.ad)
    if (bot.health <= 6 && Date.now() - koruma.sonCanUyari > 30000) {
      koruma.cevap(`Canım az (${Math.round(bot.health)}/20), dikkat!`)
      koruma.sonCanUyari = Date.now()
    }
    if (saldiriHedef) {
      // canavar kaçıp korunan oyuncudan uzaklaştıysa peşinden gitme, yanına dön
      if (sahip && saldiriHedef.position.distanceTo(sahip.position) > KORU_KOVALAMA) {
        saldiriHedef = null
        bot.pathfinder.setGoal(null)
      }
      return
    }
    if (!sahip) {
      if (!koruma.gorunmuyor) {
        koruma.cevap(`${koruma.ad}, seni göremiyorum. Yanıma gel, görünce korumaya devam ederim.`)
        koruma.gorunmuyor = true
      }
      return
    }
    koruma.gorunmuyor = false
    const ben = bot.entity.position
    const dusman = bot.nearestEntity((e) =>
      e.type === 'hostile' && !KORU_HARIC.includes(e.name) &&
      Math.abs(e.position.y - sahip.position.y) < 6 &&
      (e.position.distanceTo(sahip.position) < KORU_SAHIP_MESAFE || e.position.distanceTo(ben) < 8))
    if (dusman) {
      silahAl()
      saldiriHedef = dusman
      saldiriCevap = null // korurken her canavar için sohbete yazmasın
      bot.pathfinder.setGoal(new goals.GoalFollow(dusman, 1), true)
      console.log(`[Koruma] ${dusman.name} yaklaştı, saldırıyorum.`)
      return
    }
    if (bot.food <= 14 && !koruma.yiyor && gelisim) {
      const k = koruma
      k.yiyor = true
      gelisim.araclar.yemekYe().finally(() => { k.yiyor = false; silahAl() })
    }
    const hedef = bot.pathfinder.goal
    if (!(hedef instanceof goals.GoalFollow && hedef.entity === sahip)) {
      bot.pathfinder.setGoal(new goals.GoalFollow(sahip, 2), true)
    }
  }
  let koruTik = 0
  bot.on('physicsTick', () => { if (++koruTik % 10 === 0) koruAdim() })

  // Kendini koru: dibine gelen düşman yaratığa vur. !vur verildiyse hedefe vur.
  const NOTR_YARATIK = ['enderman', 'zombified_piglin', 'piglin']
  let sonHasar = 0
  let tik = 0
  let sonMesgulZamani = Date.now() // en son meşgul olunan an (otomatik tarla için)
  bot.on('physicsTick', () => {
    if (++tik % 12 === 0 && saldiriHedef && bot.entity) {
      if (!bot.entities[saldiriHedef.id] || !saldiriHedef.isValid) {
        if (saldiriCevap) saldiriCevap('Hedef gitti, vurmayı bıraktım.')
        saldiriHedef = null
        bot.pathfinder.setGoal(null)
      } else if (saldiriHedef.position.distanceTo(bot.entity.position) < 3.5) {
        bot.lookAt(saldiriHedef.position.offset(0, saldiriHedef.height * 0.8, 0), true)
        bot.attack(saldiriHedef)
      }
      return
    }
    if (tik % 200 === 0) zirhKontrol() // 10 saniyede bir boş zırh yuvası var mı bak
    if (tik % 600 === 0) otoUyu() // 30 saniyede bir: gece olduysa yatağa gitsin mi?
    if (mesgul || koruma || saldiriHedef || bot.isSleeping || bot.pathfinder.goal) sonMesgulZamani = Date.now()
    if (tik % 600 === 0) otoTarla() // 30 saniyede bir: 5 dk boştaysa tarlaya gitsin mi?
    if (tik % 10 !== 0 || !bot.entity) return
    if (bot.targetDigBlock || bot.currentWindow) return // kazarken / fırındayken bozmayalım
    // Tarafsızlar (enderman, domuz adamlar) vurulmadıkça saldırmaz: onlara sadece bot yeni hasar
    // aldıysa (bize saldırıyorlarsa) karşılık verir. Warden ve boss'lara hiç bulaşmaz.
    const yeniHasar = Date.now() - sonHasar < 2500
    const dusman = bot.nearestEntity((e) =>
      e.type === 'hostile' && e.position.distanceTo(bot.entity.position) < 3.5 &&
      !['warden', 'ender_dragon', 'wither'].includes(e.name) &&
      (!NOTR_YARATIK.includes(e.name) || yeniHasar))
    if (dusman) bot.attack(dusman)
  })
  bot.on('entityHurt', (e) => { if (e === bot.entity) sonHasar = Date.now() })
  bot.on('death', () => {
    if (bot.entity) {
      olumYeri = { konum: bot.entity.position.clone(), zaman: Date.now(), boyut: bot.game && bot.game.dimension }
      const p = olumYeri.konum
      console.log(`Öldü (${Math.floor(p.x)} ${Math.floor(p.y)} ${Math.floor(p.z)}), yeniden doğuyor`)
    } else {
      console.log('Öldü, yeniden doğuyor')
    }
    bot.pathfinder.setGoal(null)
    if (pvpAktif) return // dövüşte ölmek normal: işi bırakma, sohbete yazma
    const esyaIpucu = ' Eşyalarımı toplamam için 5 dakika içinde !esyalarim yaz.'
    bildirimEkle('olum', olumYeri
      ? `Bot öldü (${Math.floor(olumYeri.konum.x)} ${Math.floor(olumYeri.konum.y)} ${Math.floor(olumYeri.konum.z)}). Eşyalar için 5 dk içinde !esyalarim.`
      : 'Bot öldü.')
    if (mesgul) {
      duyur((calisanIs
        ? `Öldüm, işi bıraktım. Tekrar denemek için ${calisanIs} yaz.`
        : 'Öldüm, işi bıraktım.') + esyaIpucu)
    } else {
      duyur('Öldüm.' + esyaIpucu)
    }
    if (gelisim) gelisim.iptal()
    durduruldu = true
  })
  bot.on('kicked', (sebep) => {
    sonHata = atilmaCevir(sebep)
    console.log('Atıldı:', sonHata)
  })
  bot.on('error', (e) => {
    sonHata = hataCevir(e)
    console.log('Hata:', sonHata)
  })
  bot.on('end', (sebep) => {
    if (aktifBot === bot) {
      aktifBot = null
      panelKomut = null
      etkinlikAl = null
      if (calisiyor && !hemenBaglan) bildirimEkle('baglanti', `Bağlantı koptu (${sebep}). ${TEKRAR_BAGLANMA_SN} sn sonra tekrar denenecek.`)
    }
    if (hemenBaglan) {
      hemenBaglan = false
      console.log('Bağlantı kapatıldı, yeni ayarlarla bağlanılıyor.')
      baslat()
    } else if (calisiyor) {
      console.log('Bağlantı bitti:', sebep, `- ${TEKRAR_BAGLANMA_SN} saniye sonra tekrar denenecek`)
      tekrarPlanla()
    } else {
      console.log('Bağlantı kapatıldı.')
      durumYazi = 'Durduruldu'
    }
  })

  // Sahip listesi her komutta ayarlar.json'dan okunur: panelden değişince hemen geçerli olur.
  // Liste boşsa kimse komut veremez (yabancılar botu yönetemesin); panelden sahip ekleyin.
  function yetkiliMi(kim) {
    return ayarlar.oku().sahipler.some((s) => s.toLowerCase() === kim.toLowerCase())
  }

  function oyuncuyuBul(kim) {
    const oyuncu = bot.players[kim]
    return oyuncu && oyuncu.entity ? oyuncu.entity : null
  }

  // Yazılan ismi oyundaki oyuncu adına çevir (büyük/küçük harf fark etmez, baş harfleri yeter)
  function oyuncuAdi(yazilan) {
    const adlar = Object.keys(bot.players).filter((a) => a !== bot.username)
    const kucuk = yazilan.toLowerCase()
    return adlar.find((a) => a.toLowerCase() === kucuk) ||
      (adlar.filter((a) => a.toLowerCase().startsWith(kucuk)).length === 1
        ? adlar.find((a) => a.toLowerCase().startsWith(kucuk))
        : null)
  }

  // Uzun süren işleri tek yerden yönetir: aynı anda iki iş yapmasın, hatayı bildirsin
  // En yakın yatağa git, sağ tıkla: doğma noktası o yatak olur.
  // Gündüz bot uyuyamaz ama doğma noktası yine ayarlanır. Gece uyursa hemen kalkar.
  async function yatakSpawnAl(cevap) {
    const yatakIdleri = bot.registry.blocksArray.filter((b) => b.name.endsWith('_bed')).map((b) => b.id)
    const yatak = bot.findBlock({ matching: yatakIdleri, maxDistance: 48 })
    if (!yatak) throw new Error('48 blok içinde yatak yok')
    const p = yatak.position
    cevap(`Yatağa gidiyorum (${p.x} ${p.y} ${p.z}).`)
    bot.setControlState('sneak', false) // eğilikken sağ tık yatağa yatmaz
    await bot.pathfinder.goto(new goals.GoalNear(p.x, p.y, p.z, 2))

    // Sunucunun cevabını dinle (doğma noktası ayarlandı / gece değil / canavar var ...)
    const mesajlar = []
    const dinle = (mesaj) => {
      const ceviri = mesaj.translate || ''
      if (ceviri.startsWith('block.minecraft.') || ceviri.startsWith('sleep.')) mesajlar.push(ceviri)
    }
    bot.on('message', dinle)
    try {
      await bot.lookAt(p.offset(0.5, 0.5, 0.5))
      await bot.activateBlock(bot.blockAt(p))
      await bot.waitForTicks(30)
    } finally {
      bot.removeListener('message', dinle)
    }
    if (bot.isSleeping) {
      await bot.wake().catch(() => {})
    }
    console.log('Yatak cevapları:', mesajlar.join(', ') || 'yok')

    if (mesajlar.includes('block.minecraft.set_spawn')) {
      cevap('Doğma noktam artık bu yatak.')
    } else if (mesajlar.includes('block.minecraft.bed.not_safe')) {
      cevap('Yakında canavar var, yatak kabul etmedi. Ortalık temizlenince tekrar dene.')
    } else if (mesajlar.includes('block.minecraft.bed.too_far_away')) {
      cevap('Yatağa yeterince yaklaşamadım.')
    } else if (mesajlar.includes('block.minecraft.bed.obstructed')) {
      cevap('Yatağın üstü kapalı, kullanamıyorum.')
    } else if (mesajlar.includes('block.minecraft.bed.occupied')) {
      cevap('Yatakta başkası yatıyor.')
    } else {
      cevap('Yatağa sağ tıkladım. Doğma noktası zaten bu yataksa sunucu ayrıca bir şey demez.')
    }
  }

  // tekrar: ölünce "tekrar denemek için ... yaz" mesajında söylenecek komut (yoksa söylenmez)
  async function isYap(cevap, is, basariMesaji, hataOneki, tekrar = '') {
    if (mesgul) {
      cevap('Meşgulüm, önce !dur yaz.')
      return
    }
    korumayiBirak(cevap, 'Korumayı bıraktım, yeni işe geçiyorum.')
    mesgul = true
    durduruldu = false
    calisanIs = tekrar
    const kelimeler = sadelestir(sonKomut).split(/\s+/)
    const ad = IS_ADLARI[kelimeler.slice(0, 2).join(' ')] || IS_ADLARI[kelimeler[0]] || sonKomut || 'İş'
    isDurumu = { ad, komut: sonKomut, adim: '', sayi: null, toplam: null, baslangic: Date.now(), cevap }
    const sessiz = sonKomut === '!uyu oto' // otomatik uyku için bildirim gelmesin
    try {
      await is()
      if (basariMesaji) cevap(basariMesaji)
      if (!sessiz && !durduruldu) bildirimEkle('is', `İş bitti: ${ad}`)
    } catch (e) {
      if (!durduruldu) {
        cevap(hataOneki + e.message)
        if (!sessiz) bildirimEkle('hata', `İş yarım kaldı (${ad}): ${e.message}`)
      }
    } finally {
      mesgul = false
      calisanIs = ''
      isDurumu = null
    }
  }

  // Panel ve !durum için: bot şu an ne yapıyor
  function etkinlik() {
    if (isDurumu) {
      return {
        ad: isDurumu.ad, adim: isDurumu.adim, sayi: isDurumu.sayi, toplam: isDurumu.toplam,
        sure: Math.round((Date.now() - isDurumu.baslangic) / 1000),
      }
    }
    if (bot.isSleeping) return { ad: 'Uyuyor' }
    if (koruma) {
      return {
        ad: `${koruma.ad} adlı oyuncuyu koruyor`,
        adim: saldiriHedef ? `${saldiriHedef.name} ile savaşıyor` : (koruma.gorunmuyor ? 'Oyuncuyu göremiyor, bekliyor' : ''),
      }
    }
    if (saldiriHedef) return { ad: 'Saldırıyor', adim: saldiriHedef.username || saldiriHedef.name || '' }
    const g = bot.pathfinder.goal
    if (g instanceof goals.GoalFollow && g.entity) return { ad: `${g.entity.username || g.entity.name} adlı oyuncuyu takip ediyor` }
    if (bot.getControlState('sneak')) return { ad: 'Eğiliyor' }
    return { ad: 'Boşta' }
  }
  etkinlikAl = etkinlik
  // Uzun işler sayı bildirebilir (ör. !topla: 12/32)
  bot.mcbotIlerleme = (sayi, toplam) => {
    if (isDurumu) {
      isDurumu.sayi = sayi
      isDurumu.toplam = toplam
    }
  }
  bot.mcbotBildirim = (tur, metin) => bildirimEkle(tur, metin) // modüller bildirim verebilsin

  // !uyu oto açıksa: gece olunca, boştaysa (iş yapmıyor, kimseyi takip etmiyor) yatağa gitsin.
  // Hataları sohbete yazmaz (yatak yoksa her 30 sn'de bir şikâyet etmesin), sadece terminale.
  function otoUyu() {
    if (!otoUyku || !komutlar || mesgul || saldiriHedef || koruma || bot.isSleeping) return
    if (bot.pathfinder.goal || !komutlar.geceMi()) return
    const sessiz = (m) => console.log('[Oto uyku]', m)
    sonKomut = '!uyu oto'
    isYap(sessiz, () => komutlar.uyu(sessiz), null, 'Uyuyamadım: ')
  }

  // !tarla açıksa ve bot 5 dakikadır boştaysa tarlaya gidip olgun ekinleri toplar.
  function otoTarla() {
    if (!tarlaYapici || !tarlaYapici.acikMi() || !komutlar) return
    if (mesgul || saldiriHedef || koruma || bot.isSleeping || bot.pathfinder.goal) return
    if (Date.now() - sonMesgulZamani < 5 * 60 * 1000) return
    const sessiz = (m) => console.log('[Oto tarla]', m)
    sonKomut = '!tarla oto'
    isYap(sessiz, () => tarlaYapici.hasat(sessiz), null, 'Tarla: ')
  }

  async function komutCalistir(kim, mesaj, ozel) {
    if (kim === bot.username) return
    if (!mesaj.trim().startsWith('!')) return

    // Bu komutun cevapları: iş sürerken son cevap panelde "Şu an" satırında görünür
    const cevap = (m) => {
      if (isDurumu && isDurumu.cevap === cevap) isDurumu.adim = m
      if (/yardım edebilir mi/i.test(m)) bildirimEkle('yardim', m)
      if (ozel) return bot.whisper(kim, m)
      // Sessiz mod: cevabı sadece komutu yazana fısılda (yardım çağrıları herkese gitsin)
      if (ayarlar.oku().sessiz && !/yardım edebilir mi|yardım bekliyorum|!yardimet yazsın/i.test(m)) {
        console.log(`[Fısıltı -> ${kim}] ${m}`)
        return bot.whisper(kim, m)
      }
      return bot.chat(m)
    }
    let parcalar = sadelestir(mesaj.trim()).split(/\s+/)
    if (KISALTMA[parcalar[0]]) parcalar = KISALTMA[parcalar[0]].split(' ').concat(parcalar.slice(1))
    const komut = parcalar[0]
    const isimYazilan = mesaj.trim().split(/\s+/)[1] // oyuncu adı (büyük/küçük harfi korunmuş)
    // Sahip olmayanlar sadece bota yardım edebilir
    if (!yetkiliMi(kim) && komut !== '!yardimet') return
    sonKomut = parcalar.join(' ')
    const surumEngeli = surum.engel(komut)
    if (surumEngeli) { cevap(surumEngeli); return }

    switch (komut) {
      case '!yardim': {
        // Yardım her zaman /msg ile sadece soran oyuncuya gider (panelden sorulduysa normal cevap)
        const yardimCevap = (m) => (bot.players[kim] ? bot.chat(`/msg ${kim} ${m}`) : cevap(m))
        // Kısa yardım: tek satır kategori listesi; !yardim kategori -> 1 sn arayla birkaç satır (spam atılmasın)
        const kat = parcalar[1] && YARDIM_KATEGORI[parcalar[1]]
        if (!parcalar[1] || kat) {
          const satirlar = kat || ['Yardım: !yardim temel | hareket | is | pvp | nether | depo | sematik | arac | kisa', 'Bir komutun ayrıntısı: !yardim komut (ör. !yardim koru)']
          satirlar.forEach((satir, i) => setTimeout(() => { try { yardimCevap(satir) } catch (e) {} }, i * 1200))
          return
        }
        if (parcalar[1]) {
          const ad = parcalar[1].replace(/^!/, '')
          const ayrinti = YARDIM_AYRINTI[ad] || YARDIM_AYRINTI[YARDIM_ESANLAMLI[ad]]
          yardimCevap(ayrinti || `"${ad}" diye bir komut bilmiyorum. Komut listesi için !yardim yaz.`)
          return
        }
        YARDIM.forEach((satir) => yardimCevap(satir))
        yardimCevap('Bir komutun ayrıntısı için: !yardim komut (ör. !yardim koru)')
        return
      }

      case '!egil':
        bot.setControlState('sneak', true)
        cevap('Eğildim.')
        return

      case '!kalk':
        bot.setControlState('sneak', false)
        cevap('Kalktım.')
        return

      case '!dur':
        durduruldu = true
        if (makro) makro.durdur(bot)
        pvpIptal = true
        if (gelisim) gelisim.iptal()
        bot.pathfinder.setGoal(null)
        bot.pathfinder.stop()
        bot.stopDigging()
        bot.clearControlStates()
        saldiriHedef = null
        koruma = null
        if (bot.isSleeping) bot.wake().catch(() => {})
        cevap('Durdum.')
        return

      case '!yaz':
      case '!soyle': {
        // komuttan sonraki her şeyi olduğu gibi (büyük/küçük harf ve Türkçe karakterler korunarak) yaz
        const metin = mesaj.trim().replace(/^\S+\s*/, '').slice(0, 256)
        if (!metin) {
          cevap('Kullanım: !yaz merhaba millet')
          return
        }
        bot.chat(metin)
        return
      }

      case '!spawn':
      case '!yatak':
        await isYap(cevap, () => yatakSpawnAl(cevap), null, 'Olmadı: ')
        return

      case '!konum': {
        const p = bot.entity.position
        cevap(`Buradayım: ${Math.floor(p.x)} ${Math.floor(p.y)} ${Math.floor(p.z)}`)
        return
      }

      case '!durum': {
        const e = etkinlik()
        const sayi = e.toplam ? ` (${e.sayi}/${e.toplam})` : ''
        cevap(`Can: ${Math.round(bot.health)}/20, Açlık: ${bot.food}/20. Şu an: ${e.ad}${sayi}`)
        return
      }

      case '!gelis':
        if (!gelisim) {
          cevap('Daha dünyaya doğmadım, biraz bekle.')
          return
        }
        await isYap(
          cevap,
          () => gelisim.gelis(cevap),
          'Bitti! Demir setimi giydim.',
          'Takıldım: ',
          '!gelis'
        )
        return

      case '!ev':
        if (parcalar[1] === 'koylu' || parcalar[1] === 'koyluevi') {
          // "!ev koylu" / "!ev köylü": köylü evi (eskiden bu kelime görülmeyip taş ev yapılıyordu)
          if (!koyluYapici) {
            cevap('Daha dünyaya doğmadım, biraz bekle.')
            return
          }
          bot.setControlState('sneak', false)
          await isYap(cevap, () => koyluYapici.koylu(cevap), null, 'Köylü evi yapamadım: ', '!ev koylu')
          return
        }
        if (!evYapici) {
          cevap('Daha dünyaya doğmadım, biraz bekle.')
          return
        }
        bot.setControlState('sneak', false)
        await isYap(cevap, () => evYapici.ev(cevap), null, 'Ev yapamadım: ', '!ev')
        return

      case '!koylu':
      case '!koyluevi':
        if (!koyluYapici) {
          cevap('Daha dünyaya doğmadım, biraz bekle.')
          return
        }
        bot.setControlState('sneak', false)
        await isYap(cevap, () => koyluYapici.koylu(cevap), null, 'Köylü evi yapamadım: ', '!koylu')
        return

      case '!eve':
      case '!evegit':
      case '!esyalarim':
      case '!esyalarimi': {
        if (!komutlar) {
          cevap('Daha dünyaya doğmadım, biraz bekle.')
          return
        }
        if (komut === '!eve' && parcalar[1] !== 'git' && parcalar[1] !== 'don') {
          cevap('Kullanım: !eve git  (köylü evine: !eve git koylu, taş eve: !eve git tas)')
          return
        }
        bot.setControlState('sneak', false)
        if (komut.startsWith('!esyalarim')) {
          await isYap(cevap, () => komutlar.esyalarim(olumYeri, cevap), null, 'Toplayamadım: ')
        } else {
          await isYap(cevap, () => komutlar.eveGit(parcalar.slice(1), cevap), null, 'Eve gidemedim: ', '!eve git')
        }
        return
      }

      case '!ver':
      case '!sandik':
      case '!topla':
      case '!yap':
      case '!uyu': {
        if (!komutlar) {
          cevap('Daha dünyaya doğmadım, biraz bekle.')
          return
        }
        const kelimeler = parcalar.slice(1)
        const hamKelimeler = mesaj.trim().split(/\s+/).slice(1)
        if (komut === '!uyu' && kelimeler[0] === 'oto') {
          otoUyku = !otoUyku
          cevap(otoUyku
            ? 'Otomatik uyku açık: gece olunca boştaysam yatağa giderim. Kapatmak için yine !uyu oto yaz.'
            : 'Otomatik uyku kapalı.')
          return
        }
        if (komut === '!ver' && !kelimeler.length) {
          cevap('Kullanım: !ver demir 10  veya  !ver OyuncuAdi elmas hepsi')
          return
        }
        if ((komut === '!topla' || komut === '!yap') && !kelimeler.length) {
          cevap(komut === '!topla' ? 'Kullanım: !topla odun 32  (odun, tas, komur, demir, bakir, altin, toprak, kum, cakil)'
            : 'Kullanım: !yap mesale 8  veya  !yap tas kazma')
          return
        }
        bot.setControlState('sneak', false)
        const isler = {
          '!ver': () => komutlar.ver(kim, kelimeler, hamKelimeler, cevap),
          '!sandik': () => komutlar.sandik(kelimeler, cevap),
          '!topla': () => komutlar.topla(kelimeler, cevap),
          '!yap': () => komutlar.yap(kelimeler, cevap),
          '!uyu': () => komutlar.uyu(cevap),
        }
        const hatalar = { '!ver': 'Veremedim: ', '!sandik': 'Olmadı: ', '!topla': 'Takıldım: ', '!yap': 'Yapamadım: ', '!uyu': 'Uyuyamadım: ' }
        await isYap(cevap, isler[komut], null, hatalar[komut], komut === '!topla' ? mesaj.trim() : '')
        return
      }

      case '!yardimet':
        if (gelisim) gelisim.yardimEt(kim, cevap)
        return

      case '!envanter':
        if (gelisim) cevap(gelisim.envanterOzeti().slice(0, 250))
        return

      case '!tehlike':
        tehlike.komut(bot, parcalar, cevap)
        return

      case '!kopya':
        kopya.komut(parcalar.slice(1), cevap)
        return

      case '!gom':
        // "!gom KopyaAdi" sohbete yazıldıysa ve bu bot değilse sadece o kopya gömülür
        if (!ozel && isimYazilan && sadelestir(isimYazilan) !== 'hepsi' &&
          !kopya.adEslesir(bot.username, isimYazilan)) return
        bot.pathfinder.setGoal(null) // takip ediyorsa bıraksın
        await isYap(cevap, () => gomVeKapat(bot), 'Tamam, içerdeyim.', 'Olmadı: ')
        return

      case '!git': {
        const sayilar = parcalar.slice(1).map(Number)
        let hedef
        if (parcalar.length === 2 && isNaN(sayilar[0])) {
          // !git maden -> kayıtlı nokta
          const n = noktaBul(parcalar[1])
          if (!n) {
            const adlar = noktalar().map((x) => x.ad).join(', ')
            cevap(`"${parcalar[1]}" diye kayıtlı bir nokta yok. ${adlar ? 'Kayıtlılar: ' + adlar : 'Kaydetmek için: !kaydet ad'}`)
            return
          }
          if (n.boyut && bot.game && bot.game.dimension !== n.boyut) {
            cevap(`${n.ad} başka bir boyutta (${n.boyut}), oraya yürüyemem.`)
            return
          }
          hedef = new goals.GoalNear(n.x, n.y, n.z, 1)
        } else if ((sayilar.length !== 2 && sayilar.length !== 3) || sayilar.some(isNaN)) {
          cevap('Kullanım: !git x y z,  !git x z  ya da kayıtlı nokta: !git ad')
          return
        } else {
          hedef =
            sayilar.length === 3
              ? new goals.GoalBlock(sayilar[0], sayilar[1], sayilar[2])
              : new goals.GoalXZ(sayilar[0], sayilar[1])
        }
        await isYap(
          cevap,
          async () => {
            bot.setControlState('sneak', false) // eğilikken yavaş yürümesin
            cevap('Gidiyorum.')
            await bot.pathfinder.goto(hedef)
          },
          'Vardım.',
          'Ulaşamadım: '
        )
        return
      }

      case '!kaydet': {
        const ad = parcalar[1]
        if (!ad || !NOKTA_ADI.test(ad)) {
          cevap('Kullanım: !kaydet ad  (harf, rakam, _ ve - ; en fazla 20 harf). Örnek: !kaydet maden')
          return
        }
        if (!isNaN(Number(ad))) {
          cevap('Nokta adı sadece sayı olamaz (!git 100 200 ile karışır).')
          return
        }
        // Komutu yazan görünüyorsa onun durduğu yer, görünmüyorsa (ör. panelden) botun yeri
        const oyuncu = oyuncuyuBul(kim)
        const p = (oyuncu || bot.entity).position
        const vardi = Boolean(noktaBul(ad))
        noktaKaydet(ad, p, bot.game && bot.game.dimension)
        cevap(`${ad} ${vardi ? 'güncellendi' : 'kaydedildi'}: ${Math.floor(p.x)} ${Math.floor(p.y)} ${Math.floor(p.z)}` +
          `${oyuncu ? ' (senin durduğun yer)' : ' (benim durduğum yer)'}. Gitmek için: !git ${ad}`)
        return
      }

      case '!noktalar': {
        const liste = noktalar()
        if (!liste.length) {
          cevap('Kayıtlı nokta yok. Kaydetmek için: !kaydet ad')
          return
        }
        let satir = 'Noktalar:'
        for (const n of liste) {
          const parca = ` ${n.ad} (${n.x} ${n.y} ${n.z}),`
          if ((satir + parca).length > 240) {
            cevap(satir.replace(/,$/, ''))
            satir = ''
          }
          satir += parca
        }
        if (satir) cevap(satir.replace(/,$/, ''))
        return
      }

      case '!sil': {
        const ad = parcalar[1]
        if (!ad) {
          cevap('Kullanım: !sil ad  (kayıtlı noktayı siler)')
          return
        }
        cevap(noktaSil(ad) ? `${ad} silindi.` : `"${ad}" diye kayıtlı bir nokta yok.`)
        return
      }

      case '!sessiz': {
        const a = ayarlar.oku()
        const yeni = parcalar[1] === 'ac' ? true : parcalar[1] === 'kapat' ? false : !a.sessiz
        ayarlar.yaz({ ...a, sessiz: yeni })
        cevap(yeni
          ? 'Sessiz mod açık: cevaplarımı sadece komutu yazana fısıldayacağım. Kapatmak için: !sessiz'
          : 'Sessiz mod kapalı: cevaplarımı herkese yazacağım.')
        return
      }

      case '!at':
      case '!tekne': {
        const tur = komut === '!at' ? 'at' : 'tekne'
        await isYap(cevap, () => binek.yap(bot, tur, cevap, parcalar.slice(1), () => durduruldu, noktaBul), null, (tur === 'at' ? 'At: ' : 'Tekne: '))
        return
      }

      case '!in':
        cevap(binek.in(bot) ? 'İndim.' : 'Bir şeye binmiyorum.')
        return

      case '!balik': {
        if (!komutlar) {
          cevap('Daha dünyaya doğmadım, biraz bekle.')
          return
        }
        await isYap(cevap, () => komutlar.balik(parcalar.slice(1), cevap), null, 'Balık tutamadım: ', '!balik')
        return
      }

      case '!gel': {
        const oyuncu = oyuncuyuBul(kim)
        if (!oyuncu) {
          cevap('Seni göremiyorum, çok uzaktasın. Koordinat ver: !git x y z')
          return
        }
        const p = oyuncu.position
        await isYap(
          cevap,
          async () => {
            bot.setControlState('sneak', false)
            cevap('Geliyorum.')
            await bot.pathfinder.goto(new goals.GoalNear(p.x, p.y, p.z, 2))
          },
          'Geldim.',
          'Gelemedim: '
        )
        return
      }

      case '!takip': {
        if (mesgul) {
          cevap('Meşgulüm, önce !dur yaz.')
          return
        }
        const ad = isimYazilan ? oyuncuAdi(isimYazilan) : kim
        if (!ad) {
          cevap(`${isimYazilan} adında bir oyuncu bulamadım.`)
          return
        }
        const oyuncu = oyuncuyuBul(ad)
        if (!oyuncu) {
          cevap(`${ad} çok uzakta, göremiyorum.`)
          return
        }
        saldiriHedef = null
        koruma = null
        bot.setControlState('sneak', false)
        bot.pathfinder.setGoal(new goals.GoalFollow(oyuncu, 2), true)
        cevap(`${ad === kim ? 'Seni' : ad + ' adlı oyuncuyu'} takip ediyorum. Bırakmam için !dur yaz.`)
        return
      }

      case '!pvp': {
        const ad = isimYazilan ? oyuncuAdi(isimYazilan) : null
        if (!ad) {
          cevap(isimYazilan ? `${isimYazilan} adında bir oyuncu bulamadım.` : 'Kullanım: !pvp oyuncuadı')
          return
        }
        const hedef = oyuncuyuBul(ad)
        if (!hedef) {
          cevap(`${ad} çok uzakta, göremiyorum.`)
          return
        }
        saldiriHedef = null
        pvpIptal = false
        isYap(cevap, async () => {
          pvpAktif = true
          try {
            cevap(`${ad} ile dövüşüyorum! Bırakmam için !dur yaz.`)
            const s = await pvp.dovus(bot, hedef, { iptal: () => pvpIptal })
            if (s.kazandi === true) cevap(`Kazandım! (${s.stil} taktiği, ${s.vurdu} vurdum, ${s.yedi} yedim)`)
            else if (s.kazandi === false) cevap(`Kaybettim, bir dahakine başka şey denerim. (${s.stil}, ${s.vurdu} vurdum, ${s.yedi} yedim)`)
            else if (!pvpIptal) cevap('Dövüş yarım kaldı (rakip gitti ya da süre doldu).')
          } finally { pvpAktif = false }
        }, null, 'Dövüşemedim: ')
        return
      }

      case '!koru': {
        if (mesgul) {
          cevap('Meşgulüm, önce !dur yaz.')
          return
        }
        if (['kapat', 'birak', 'dur'].includes(parcalar[1])) {
          if (koruma) korumayiBirak(cevap, 'Korumayı bıraktım.')
          else cevap('Zaten kimseyi korumuyorum.')
          return
        }
        const ad = isimYazilan ? oyuncuAdi(isimYazilan) : kim
        if (!ad) {
          cevap(`${isimYazilan} adında bir oyuncu bulamadım.`)
          return
        }
        if (!oyuncuyuBul(ad)) {
          cevap(`${ad === kim ? 'Seni' : ad + ' adlı oyuncuyu'} göremiyorum, çok uzaktasın. Önce yanıma gel.`)
          return
        }
        saldiriHedef = null
        bot.setControlState('sneak', false)
        koruma = { ad, cevap, gorunmuyor: false, sonCanUyari: 0, yiyor: false }
        silahAl()
        cevap(`${ad === kim ? 'Seni' : ad + ' adlı oyuncuyu'} koruyorum: yanından ayrılmam, yaklaşan canavarlara saldırırım. Bırakmam için !dur yaz.`)
        return
      }

      case '!vur':
      case '!yumruk': {
        if (mesgul) {
          cevap('Meşgulüm, önce !dur yaz.')
          return
        }
        let hedef = null
        let hedefAdi = ''
        if (isimYazilan) {
          const ad = oyuncuAdi(isimYazilan)
          if (!ad) {
            cevap(`${isimYazilan} adında bir oyuncu bulamadım.`)
            return
          }
          hedef = oyuncuyuBul(ad)
          hedefAdi = ad
          if (!hedef) {
            cevap(`${ad} çok uzakta, göremiyorum.`)
            return
          }
        } else {
          // isim yoksa en yakın yaratık (oyuncu değil)
          hedef = bot.nearestEntity((e) =>
            ['hostile', 'mob', 'animal', 'passive'].includes(e.type) &&
            e.position.distanceTo(bot.entity.position) < 16)
          hedefAdi = hedef ? hedef.name : ''
          if (!hedef) {
            cevap('Yakında vuracak bir şey yok. Kullanım: !vur oyuncuadı')
            return
          }
        }
        if (komut === '!yumruk') {
          // envanterde kılıç varsa en iyisini eline al, yoksa yumrukla vur
          const SIRA = ['netherite', 'diamond', 'iron', 'stone', 'golden', 'wooden']
          const kilic = bot.inventory.items()
            .filter((it) => it.name.endsWith('_sword'))
            .sort((a, b) => SIRA.indexOf(a.name.split('_')[0]) - SIRA.indexOf(b.name.split('_')[0]))[0]
          try {
            if (kilic) await bot.equip(kilic, 'hand')
            else await bot.unequip('hand')
          } catch (e) { /* olmazsa elindekiyle vurur */ }
        }
        bot.setControlState('sneak', false)
        koruma = null
        saldiriHedef = hedef
        saldiriCevap = cevap
        bot.pathfinder.setGoal(new goals.GoalFollow(hedef, 1), true)
        cevap(`${hedefAdi} hedefim! Bırakmam için !dur yaz.`)
        return
      }

      default: {
        // Bilinmeyen komut: çok benzeyen bir komut varsa öner; yoksa sessiz kal
        // (başka eklentilerin ! komutlarına karışmasın, sohbet dolmasın)
        const oneri = komutOner(komut)
        if (oneri) cevap(`${komut} diye bir komutum yok. ${oneri} mi demek istedin? (Hepsi: !yardim)`)
        return
      }
    }
  }

  bot.on('chat', (kim, mesaj) => komutCalistir(kim, mesaj, false))
  // Bildirim: biri sohbette botun adını yazdıysa (komut değilse) ya da bota fısıldadıysa
  bot.on('chat', (kim, mesaj) => {
    if (kim === bot.username || mesaj.trim().startsWith('!')) return
    if (mesaj.toLowerCase().includes(bot.username.toLowerCase())) bildirimEkle('ad', `${kim}: ${mesaj}`)
  })
  bot.on('whisper', (kim, mesaj) => {
    if (kim === bot.username || mesaj.trim().startsWith('!')) return
    bildirimEkle('ad', `${kim} (fısıltı): ${mesaj}`)
  })
  // Bildirim: canı azaldı (en fazla 30 saniyede bir)
  bot.on('health', () => {
    if (bot.health > 0 && bot.health <= 6 && Date.now() - sonCanBildirimi > 30000) {
      sonCanBildirimi = Date.now()
      bildirimEkle('can', `Botun canı az: ${Math.round(bot.health)}/20`)
    }
  })
  panelKomut = (kim, mesaj) => komutCalistir(kim, mesaj, false)
  bot.on('whisper', (kim, mesaj) => komutCalistir(kim, mesaj, true))
  // Takım modu: başka MCBot'tan gelen "#mcb sahip !komut" fısıltıları
  if (takim) bot.on('whisper', (kim, mesaj) => takim.fisilti(bot, kim, mesaj, yetkiliMi, (sahip, k) => komutCalistir(sahip, k, false)))
  // Tehlike koruması (PvP dışı totem/kalkan) ve koşullu görevler (Ultra)
  bot.once('spawn', () => {
    tehlike.baslat(bot, () => ({ pvp: pvpAktif || Boolean(saldiriHedef), mesgul }))
    if (kosul && !surum.engel('!kosul')) {
      kosul.baslat(bot, (k) => { const sahip = ayarlar.oku().sahipler[0]; return sahip ? komutCalistir(sahip, k, false) : null }, () => mesgul)
    }
  })
}

async function gomVeKapat(bot) {
  // 3 blok kazıp 1'ini geri koyuyoruz, böylece bot 2 blok derinliğinde kapalı çukurda kalıyor.
  let kazilan = 0
  for (let i = 0; i < 3; i++) {
    const alt = bot.blockAt(bot.entity.position.offset(0, -1, 0))
    if (!alt || alt.name === 'air') break
    if (!bot.canDigBlock(alt)) throw new Error(alt.name + ' kazılamıyor')
    await bot.dig(alt)
    await bot.waitForTicks(15) // düşmesini ve bloğu toplamasını bekle
    kazilan++
  }
  if (kazilan < 3) throw new Error('3 blok kazamadım, altım boş ya da kazılamıyor')

  // Elde koyulacak blok bul
  const blok = bot.inventory.items().find((it) => bot.registry.blocksByName[it.name])
  if (!blok) throw new Error('envanterde blok yok')
  await bot.equip(blok, 'hand')

  // Başımızın 2 üstündeki hücreyi kapat (yan duvarlara yaslanarak)
  const p = bot.entity.position.floored()
  const hedef = p.offset(0, 2, 0)
  const yonler = [new Vec3(1, 0, 0), new Vec3(-1, 0, 0), new Vec3(0, 0, 1), new Vec3(0, 0, -1)]
  for (const y of yonler) {
    const ref = bot.blockAt(hedef.plus(y))
    if (ref && ref.boundingBox === 'block') {
      await bot.lookAt(hedef.offset(0.5, 0.5, 0.5))
      await bot.placeBlock(ref, y.scaled(-1))
      return
    }
  }
  throw new Error('yaslanacak duvar bulunamadı')
}

// Bulut (web sürümü): web/sunucu.js bu dosyayı her kullanıcı için ayrı işlem olarak başlatır.
// Orada panel/LAN/güncelleme kontrolü yok; komutlar ve durum ana işlemle mesajlaşarak gider.
const BULUT = process.env.MCBOT_BULUT === '1'
const panel = BULUT ? null : panelBaslat(kontrol)
if (BULUT) {
  process.on('message', (m) => {
    if (!m) return
    if (m.tur === 'sohbet' && aktifBot && m.metin) aktifBot.chat(String(m.metin).slice(0, 250))
    if (m.tur === 'komut' && m.metin) { const h = kontrol.komut(String(m.metin).slice(0, 250)); if (h) console.log(h) }
    if (m.tur === 'durdur') { kontrol.durdur(); setTimeout(() => process.exit(0), 1500) }
  })
  setInterval(() => {
    if (!process.send) return
    let d = null
    try { d = kontrol.durumAl() } catch (e) { /* bot hazır değil */ }
    process.send({ tur: 'durum', yazi: durumYazi, oyunda: Boolean(aktifBot && aktifBot.entity), bot: d && d.bot, is: d && d.is })
  }, 3000).unref()
  process.on('disconnect', () => process.exit(0)) // ana sunucu kapanırsa bot da kapansın
} else {
  lan.dinle() // panelde "LAN dünyası" seçilince açık dünyalar hemen listelensin
  guncelleme.baslat()
  // Masaüstü uygulaması (main.js) botu ayrı işlem olarak açar: panel adresini ona bildir
  if (process.env.MCBOT_COCUK === '1' && process.send) {
    panel.hazir
      .then((adres) => process.send({ tur: 'panel', adres }))
      .catch((e) => process.send({ tur: 'hata', mesaj: String((e && e.message) || e) }))
    process.on('message', (m) => {
      if (m && m.tur === 'durdur') { kontrol.durdur(); setTimeout(() => process.exit(0), 700) }
    })
    process.on('disconnect', () => process.exit(0)) // pencere kapanırsa bot da kapansın
  }
}
baslat()

// Uygulama (main.js) botu kapatmak ve paneli açmak için bunları kullanır
module.exports = { kontrol, panelHazir: panel ? panel.hazir : Promise.resolve(null) }
