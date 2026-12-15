import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/marcellus/400.css';
import '@fontsource/amiri/arabic-400.css';
import '@fontsource/amiri/arabic-700.css';
import '@fontsource/noto-serif/greek-600.css';
import './style.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Preferences } from '@capacitor/preferences';

const native = Capacitor.isNativePlatform();
const $ = id => document.getElementById(id);
const VARSAYILAN_MODEL = 'gemini-3.8-flash';
const DILLER = [['oto', 'Otomatik'], ['osm', 'Osmanlıca'], ['lat', 'Latince'], ['grc', 'Antik Yunanca'], ['byz', 'Bizans Yunancası']];
const DIL_ADI = { oto: 'dili kendin belirle (Osmanlı Türkçesi, Arapça, Farsça, Latince, Antik Yunanca, Bizans Yunancası veya başka)', osm: 'Osmanlı Türkçesi (Arap harfli; Arapça/Farsça ibareler içerebilir)', lat: 'Latince', grc: 'Antik Yunanca', byz: 'Bizans (Orta Çağ) Yunancası' };
const IKON_AYAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>';

let dil = 'oto', resim = null, son = null, mesgul = false, anahtar = '', model = VARSAYILAN_MODEL, konusuyor = false;
const acikModallar = [];

/* ---------------- Ayarlar (telefonda saklanır) ---------------- */
async function ayarYukle() {
  try {
    anahtar = (await Preferences.get({ key: 'gemini_anahtar' })).value || '';
    model = (await Preferences.get({ key: 'gemini_model' })).value || VARSAYILAN_MODEL;
  } catch { }
}
async function ayarKaydet() {
  await Preferences.set({ key: 'gemini_anahtar', value: anahtar });
  await Preferences.set({ key: 'gemini_model', value: model });
}

/* ---------------- İskelet ---------------- */
document.getElementById('app').innerHTML = `
<header><div class="w"><div><h1>Kitabe</h1><p>Eski yazıları okur, anlatır</p></div><button class="ayar-btn" id="ayarBtn" aria-label="Ayarlar">${IKON_AYAR}</button></div></header>
<main id="kaydir"><div class="w">
  <div class="uyari" id="anahtarUyari" hidden><b>Bir adım kaldı</b><p>Okuma için Gemini API anahtarınızı ekleyin. Anahtar yalnızca bu telefonda saklanır.</p><button class="btn mavi" id="anahtarEkle">Anahtarı ekle</button></div>
  <button class="alan" id="alan" type="button" style="margin-top:14px">
    <div class="bos" id="bos">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="4"/></svg>
      <b>Fotoğraf çek ya da seç</b>
      <span class="not">Yazıyı karşıdan, iyi ışıkta ve olabildiğince yakın çekin.</span>
    </div>
    <img id="onizleme" alt="Okunacak yazının fotoğrafı" hidden>
    <span class="degistir" id="degistir" hidden>Değiştir</span>
  </button>
  <input id="dosya" type="file" accept="image/*" hidden>
  <div class="panel">
    <div class="grup"><b>Yazının dili</b><div class="cipler" id="dil">${DILLER.map(([k, t]) => `<button class="cip" data-d="${k}" aria-pressed="${k === dil}">${t}</button>`).join('')}</div></div>
    <label class="anahtar"><input type="checkbox" id="trans" checked>Latin harfli okunuşu da göster (transkripsiyon)</label>
    <label class="anahtar"><input type="checkbox" id="gorunen" checked>Sadece görüneni oku (tahminle tamamlama yapma)</label>
    <button class="btn" id="oku" disabled>Yazıyı oku</button>
    <p class="durum" id="durum" role="status"></p>
  </div>
  <section id="bekle" class="yukleniyor" hidden><span class="donen"></span><span id="bekleYazi">Yazı inceleniyor…</span></section>
  <section class="sonuc" id="sonuc" hidden>
    <div class="sonuc-bas"><div><h2 id="sBaslik">Okuma sonucu</h2><div class="rozetler" id="sRozet"></div></div>
      <div class="eylem"><button class="btn ikincil" id="dinle">🔊 Anlamını dinle</button><button class="btn ikincil" id="kopya">Kopyala</button></div></div>
    <div class="buluntu" id="kBuluntu" hidden><b>Yeni bir buluntu olabilir</b>
      <p>Bu yazıt kayıtlı, yayımlanmış bir eser olarak tanınmadı. Türkiye'de tarihi eser bulanlar, bulduklarını <b>en geç 3 gün içinde</b> en yakın müze müdürlüğüne, köyde muhtara, diğer yerlerde mülki amire bildirmekle yükümlüdür (2863 sayılı Kanun, madde 4).</p>
      <p>Eseri yerinden oynatmayın, temizlemeye çalışmayın; yerini ve fotoğraflarını saklayın.</p></div>
    <div class="kartlar">
      <div class="kart genis"><h3>Ne anlama geliyor?</h3><div class="metin anlam" id="sCeviri"></div></div>
      <div class="kart"><h3>Özgün yazı</h3><div class="metin ozgun" id="sOzgun" dir="auto"></div></div>
      <div class="kart" id="kTrans"><h3>Okunuşu (transkripsiyon)</h3><div class="metin" id="sTrans"></div></div>
      <div class="kart genis"><h3>Açıklama</h3><div class="metin" id="sAciklama"></div></div>
      <div class="kart genis" id="kBelirsiz"><h3>Emin olunamayan yerler</h3><ul id="sBelirsiz"></ul></div>
    </div>
    <p class="not" style="margin-top:14px">Okuma yapay zekâ ile yapılır ve hata içerebilir, özellikle el yazısı ve aşınmış taşlarda. Önemli belgeler için bir uzmana danışın.</p>
  </section>
  <section class="gecmis" id="gecmis" hidden><h2>Son okumalar</h2><div class="liste" id="liste"></div></section>
</div></main>`;

const durum = (t, hata) => { $('durum').textContent = t; $('durum').className = 'durum' + (hata ? ' hata' : ''); };

$('dil').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; dil = b.dataset.d; [...$('dil').children].forEach(x => x.setAttribute('aria-pressed', x === b)); };

/* ---------------- Fotoğraf ---------------- */
async function kucult(blob, max = 2000) {
  const bmp = await createImageBitmap(blob);
  const o = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * o); c.height = Math.round(bmp.height * o);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .88));
}
async function resimAyarla(blob) {
  try { resim = await kucult(blob); } catch { durum('Bu fotoğraf açılamadı. Başka bir fotoğraf deneyin.', true); return; }
  $('onizleme').src = URL.createObjectURL(resim);
  $('onizleme').hidden = false; $('bos').hidden = true; $('degistir').hidden = false; $('alan').classList.add('dolu');
  $('oku').disabled = mesgul; durum('Hazır. "Yazıyı oku"ya basın.');
}
$('alan').onclick = async () => {
  if (!native) return $('dosya').click();
  try {
    const f = await Camera.getPhoto({ resultType: CameraResultType.Uri, source: CameraSource.Prompt, quality: 90, width: 2400, correctOrientation: true, promptLabelHeader: 'Fotoğraf', promptLabelPhoto: 'Galeriden seç', promptLabelPicture: 'Fotoğraf çek', promptLabelCancel: 'Vazgeç' });
    const blob = await (await fetch(f.webPath)).blob();
    resimAyarla(blob);
  } catch (e) {
    const m = String(e?.message || e);
    if (!/cancel/i.test(m)) durum('Kamera açılamadı: ' + m, true);
  }
};
$('dosya').onchange = e => { const f = e.target.files[0]; if (f) resimAyarla(f); e.target.value = ''; };

/* ---------------- Gemini ile okuma ---------------- */
function istem(trans, gorunen) {
  return `Sen tarihî yazıtlar ve belgeler konusunda uzman bir epigraf ve paleografsın. Ekteki fotoğraftaki yazıyı oku.
Yazının dili: ${DIL_ADI[dil]}.
Kurallar:
- Uydurma yapma. Okuyamadığın harf ya da kelimeleri özgün metinde ve okunuşta [?] ile, kırık/eksik kısımları [...] ile göster.
${gorunen
  ? '- YALNIZCA fotoğrafta gerçekten görünen harfleri oku. Yazıt bilinen bir esere benzese bile ezberinden ya da başka kaynaklardan tamamlama YAPMA; görünmeyen her yeri [?] veya [...] olarak bırak. Çeviriyi yalnızca okunan kısma göre yap. Eksik yerlerin olası anlamını istersen açıklamada "olası" diye ayrıca belirt.'
  : '- Kırık ya da eksik yerleri epigrafi kurallarına göre tamamlayabilirsin, ama tamamladığın her yeri özgün metinde ve okunuşta köşeli parantez [ ] içinde göster ve belirsiz listesinde belirt.'}
- Tahmin ettiğin okumaları "belirsiz" listesinde açıkça belirt.
- Tarih geçiyorsa (Hicri, Rumi, Roma konsüllük yılı, Bizans endiksiyonu, dünya yılı vb.) Miladi karşılığını ver.
- Kısaltmaları (ör. Latincede IMP, COS) açıklamada aç.
- Türkçe yaz; çeviri sade, günümüz Türkçesiyle ve kolay anlaşılır olsun.
Yalnızca şu alanları içeren JSON döndür:
{"bulundu": fotoğrafta okunacak yazı varsa true yoksa false,
 "dil": "yazının dili",
 "tur": "kitabe, mezar taşı, belge, mektup, sikke, el yazması, tapu, diğer…",
 "yazi": "yazı türü/hat (ör. nesih, sülüs, talik, rika, divani; kapital, unsiyal…)",
 "ozgun": "yazının özgün alfabesiyle, satır satır",
 "transkripsiyon": ${trans ? '"Latin harfleriyle okunuşu, satır satır (Osmanlıcada yaygın transkripsiyon harfleriyle)"' : '"" (boş bırak)'},
 "ceviri": "günümüz Türkçesiyle anlamı",
 "aciklama": "2-5 cümle: ne olduğu, kim için/kim tarafından, ne zaman, ilginç bir not",
 "tarih": "Miladi tarih ya da dönem tahmini, bilinmiyorsa boş",
 "guven": "yüksek | orta | düşük",
 "belirsiz": ["emin olunamayan yerler hakkında kısa notlar"],
 "eser_mi": fotoğraftaki nesne taşınır ya da taşınmaz bir tarihî eser ise (taş yazıt, kitabe, mezar taşı, stel, lahit, mil taşı, sikke, mozaik vb.) true; kâğıt aile belgesi, mektup, tapu, kitap sayfası ya da modern bir kopya ise false,
 "bilinen": "bu yazıtın yayımlanmış/kayıtlı bilinen bir eser olduğundan eminsen 'evet', değilsen 'bilinmiyor'",
 "bilinen_not": "bilinen bir eserse kısaca hangisi olduğu (yeri, müzesi ya da yayın adı); değilse boş"}`;
}
const base64 = blob => new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.onerror = j; f.readAsDataURL(blob); });
function jsonBul(t) {
  const s = String(t || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw { kod: 'json' };
  return JSON.parse(s.slice(a, b + 1));
}
async function geminiOku(blob, trans, gorunen) {
  const govde = {
    contents: [{ role: 'user', parts: [{ text: istem(trans, gorunen) }, { inline_data: { mime_type: 'image/jpeg', data: await base64(blob) } }] }],
    generationConfig: { responseMimeType: 'application/json' }
  };
  const ctrl = new AbortController(); const zam = setTimeout(() => ctrl.abort(), 90000);
  let r;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': anahtar }, body: JSON.stringify(govde), signal: ctrl.signal
    });
  } catch (e) { throw { kod: e?.name === 'AbortError' ? 'zaman' : 'ag' }; }
  finally { clearTimeout(zam); }
  let j = null; try { j = await r.json(); } catch { }
  if (!r.ok) throw { kod: 'http', durum: r.status, mesaj: j?.error?.message || '' };
  const parca = j?.candidates?.[0]?.content?.parts || [];
  const metin = parca.filter(p => !p.thought).map(p => p.text || '').join('');
  if (!metin) throw { kod: 'bos', neden: j?.candidates?.[0]?.finishReason || j?.promptFeedback?.blockReason };
  return jsonBul(metin);
}
function hataMetni(e) {
  if (e?.kod === 'ag') return 'İnternete bağlanılamadı. Bağlantınızı kontrol edin.';
  if (e?.kod === 'zaman') return 'Cevap çok gecikti. Tekrar deneyin.';
  if (e?.kod === 'json' || e?.kod === 'bos') return 'Okuma sonucu anlaşılamadı. Tekrar deneyin.';
  if (e?.kod === 'http') {
    const m = e.mesaj || '';
    if (e.durum === 400 && /api key/i.test(m)) return 'Gemini API anahtarı geçersiz. Ayarlardan kontrol edin.';
    if (e.durum === 403) return 'Bu API anahtarının yetkisi yok. Ayarlardan anahtarı kontrol edin.';
    if (e.durum === 404) return `"${model}" modeli bulunamadı. Ayarlardan model adını değiştirin.`;
    if (e.durum === 429) return 'Gemini kullanım sınırına ulaşıldı. Biraz bekleyip tekrar deneyin.';
    if (e.durum >= 500) return 'Gemini şu an cevap vermiyor. Biraz sonra tekrar deneyin.';
    return 'Okuma yapılamadı (' + e.durum + '). ' + m.slice(0, 160);
  }
  return 'Okuma tamamlanamadı. Tekrar deneyin.';
}
const ASAMA = ['Yazı inceleniyor…', 'Harfler çözülüyor…', 'Okunuş hazırlanıyor…', 'Anlamı Türkçeye aktarılıyor…'];
$('oku').onclick = async () => {
  if (!resim || mesgul) return;
  if (!anahtar) return ayarlar();
  mesgul = true; $('oku').disabled = true; durum('');
  $('sonuc').hidden = true; $('bekle').hidden = false;
  let i = 0; const zam = setInterval(() => { i = (i + 1) % ASAMA.length; $('bekleYazi').textContent = ASAMA[i]; }, 4000);
  try {
    const v = await geminiOku(resim, $('trans').checked, $('gorunen').checked);
    if (!v.bulundu) durum('Bu fotoğrafta okunabilir bir yazı bulunamadı. Yazıya daha yakından ve düz açıyla çekmeyi deneyin.', true);
    else { goster(v); kaydet(v); }
  } catch (e) { durum(hataMetni(e), true); }
  finally { clearInterval(zam); $('bekle').hidden = true; mesgul = false; $('oku').disabled = !resim; }
};

const bilinenMi = v => String(v.bilinen || '').toLocaleLowerCase('tr').startsWith('evet');
const ilkBuyuk = s => s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s;
function goster(v) {
  son = v;
  $('sBaslik').textContent = [v.tur, v.dil].filter(Boolean).map(ilkBuyuk).join(' · ') || 'Okuma sonucu';
  const g = String(v.guven || '').toLocaleLowerCase('tr'), gk = g.startsWith('y') ? 'yuksek' : g.startsWith('o') ? 'orta' : 'dusuk';
  $('sRozet').replaceChildren(...[[`Okuma güveni: ${v.guven || 'bilinmiyor'}`, gk], [v.yazi, ''], [v.tarih, ''], [bilinenMi(v) ? 'Bilinen eser' + (v.bilinen_not ? ': ' + String(v.bilinen_not).slice(0, 80) : '') : '', 'yuksek']].filter(([t]) => t).map(([t, c]) => { const s = document.createElement('span'); s.className = 'rozet ' + c; s.textContent = t; return s; }));
  $('sCeviri').textContent = v.ceviri || '—';
  $('sOzgun').textContent = v.ozgun || '—';
  $('sTrans').textContent = v.transkripsiyon || '';
  $('kTrans').hidden = !v.transkripsiyon;
  $('sAciklama').textContent = v.aciklama || '—';
  const b = Array.isArray(v.belirsiz) ? v.belirsiz.filter(Boolean).map(String) : [];
  $('sBelirsiz').replaceChildren(...b.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
  $('kBelirsiz').hidden = !b.length;
  $('kBuluntu').hidden = !(v.eser_mi === true && !bilinenMi(v));
  $('sonuc').hidden = false;
  setTimeout(() => $('sonuc').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

/* ---------------- Sesli okuma (telefonun Türkçe sesi) ---------------- */
function dinleDurum(c) { konusuyor = c; $('dinle').textContent = c ? '⏹ Durdur' : '🔊 Anlamını dinle'; }
$('dinle').onclick = async () => {
  if (!son) return;
  if (konusuyor) { try { native ? await TextToSpeech.stop() : speechSynthesis.cancel(); } catch { } return dinleDurum(false); }
  const metin = [son.ceviri, son.aciklama].filter(Boolean).join('. ');
  dinleDurum(true);
  try {
    if (native) await TextToSpeech.speak({ text: metin, lang: 'tr-TR', rate: 0.95, category: 'playback' });
    else await new Promise((r, j) => { const u = new SpeechSynthesisUtterance(metin); u.lang = 'tr-TR'; u.onend = r; u.onerror = j; speechSynthesis.speak(u); });
  } catch { durum('Sesli okuma yapılamadı. Telefonda Türkçe ses paketinin yüklü olduğundan emin olun.', true); }
  dinleDurum(false);
};
$('kopya').onclick = async () => {
  if (!son) return;
  const t = [$('sBaslik').textContent, '', 'Anlamı:', son.ceviri, '', 'Özgün yazı:', son.ozgun, son.transkripsiyon ? '\nOkunuşu:\n' + son.transkripsiyon : '', '', 'Açıklama:', son.aciklama].join('\n');
  try { await navigator.clipboard.writeText(t); $('kopya').textContent = 'Kopyalandı ✓'; setTimeout(() => $('kopya').textContent = 'Kopyala', 2000); } catch { durum('Kopyalanamadı.', true); }
};

/* ---------------- Geçmiş ---------------- */
const GECMIS = 'kitabe.gecmis';
const gecmisOku = () => { try { return JSON.parse(localStorage.getItem(GECMIS) || '[]'); } catch { return []; } };
async function kaydet(v) {
  let kucuk = '';
  try { const b = await kucult(resim, 160); kucuk = 'data:image/jpeg;base64,' + await base64(b); } catch { }
  try { localStorage.setItem(GECMIS, JSON.stringify([{ v, k: kucuk, t: Date.now() }, ...gecmisOku()].slice(0, 20))); } catch { }
  gecmisCiz();
}
function gecmisCiz() {
  const L = gecmisOku(); $('gecmis').hidden = !L.length;
  $('liste').replaceChildren(...L.map(o => {
    const b = document.createElement('button'); b.className = 'oge'; b.type = 'button';
    const im = document.createElement('img'); im.alt = ''; if (String(o.k).startsWith('data:image/')) im.src = o.k;
    const d = document.createElement('div'); const t = document.createElement('b'); t.textContent = [o.v.tur, o.v.dil].filter(Boolean).map(ilkBuyuk).join(' · ') || 'Okuma';
    const s = document.createElement('small'); const c = String(o.v.ceviri || ''); s.textContent = c.slice(0, 90) + (c.length > 90 ? '…' : '');
    d.append(t, s); b.append(im, d); b.onclick = () => goster(o.v); return b;
  }));
}

/* ---------------- Ayarlar ekranı ---------------- */
function modal(baslik, html) {
  const a = document.createElement('div'); a.className = 'modal-arka';
  a.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-bas"><h2></h2><button class="kapat" data-kapat aria-label="Kapat">✕</button></div><div>${html}</div></div>`;
  a.querySelector('h2').textContent = baslik;
  const kapat = () => { a.remove(); const i = acikModallar.indexOf(kapat); if (i >= 0) acikModallar.splice(i, 1); };
  a.addEventListener('click', e => { if (e.target === a || e.target.closest('[data-kapat]')) kapat(); });
  document.body.append(a); acikModallar.push(kapat);
  return { el: a, kapat };
}
function ayarlar() {
  const m = modal('Ayarlar', `<form class="form" id="af" novalidate>
    <label class="alanlbl">Gemini API anahtarı<input type="password" id="aAnahtar" autocomplete="off" placeholder="AQ.… ya da AIza…"></label>
    <label class="anahtar"><input type="checkbox" id="aGoster">Anahtarı göster</label>
    <label class="alanlbl">Model<input type="text" id="aModel" autocomplete="off"></label>
    <p class="not">Varsayılan: ${VARSAYILAN_MODEL}. "Model bulunamadı" hatası alırsanız Google AI Studio'daki güncel model adını yazın.</p>
    <p class="durum" id="aDurum"></p>
    <div class="eylem"><button type="button" class="btn ikincil" id="aDene">Bağlantıyı dene</button><button class="btn mavi">Kaydet</button></div>
    <h3 style="margin-top:10px">Anahtar nasıl alınır?</h3>
    <ol class="adimlar"><li>aistudio.google.com adresine Google hesabınızla girin.</li><li>"Get API key" bölümünden yeni bir anahtar oluşturun.</li><li>AQ. (ya da AIza) ile başlayan anahtarı "Anahtarı kopyala" ile kopyalayıp yukarıya yapıştırın.</li></ol>
    <p class="not">Anahtar yalnızca bu telefonda saklanır, başka hiçbir yere gönderilmez; okumalar doğrudan Google Gemini'ye yapılır. Anahtarınızı kimseyle paylaşmayın.</p>
  </form>`);
  const el = m.el;
  el.querySelector('#aAnahtar').value = anahtar;
  el.querySelector('#aModel').value = model;
  el.querySelector('#aGoster').onchange = e => { el.querySelector('#aAnahtar').type = e.target.checked ? 'text' : 'password'; };
  const al = () => ({ a: el.querySelector('#aAnahtar').value.replace(/\s+/g, ''), m: el.querySelector('#aModel').value.trim() || VARSAYILAN_MODEL });
  const d = (t, h) => { const x = el.querySelector('#aDurum'); x.textContent = t; x.className = 'durum' + (h ? ' hata' : ''); };
  el.querySelector('#aDene').onclick = async () => {
    const { a, m: md } = al(); if (!a) return d('Önce anahtarı yapıştırın.', true);
    d('Deneniyor…');
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(md)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': a }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Sadece "tamam" yaz.' }] }] }) });
      if (r.ok) d('Bağlantı başarılı ✓'); else { let j = null; try { j = await r.json(); } catch { } const eskiModel = model; model = md; d(hataMetni({ kod: 'http', durum: r.status, mesaj: j?.error?.message }), true); model = eskiModel; }
    } catch { d('İnternete bağlanılamadı.', true); }
  };
  el.querySelector('#af').onsubmit = async e => {
    e.preventDefault(); const { a, m: md } = al();
    if (a && !/^[A-Za-z0-9_.\-]{20,}$/.test(a)) return d('Anahtar biçimi hatalı görünüyor.', true);
    anahtar = a; model = md; await ayarKaydet(); m.kapat(); anahtarUyari(); durum(anahtar ? 'Ayarlar kaydedildi.' : '');
  };
}
function anahtarUyari() { $('anahtarUyari').hidden = !!anahtar; }
$('ayarBtn').onclick = ayarlar;
$('anahtarEkle').onclick = ayarlar;

if (native) App.addListener('backButton', () => { if (acikModallar.length) acikModallar[acikModallar.length - 1](); else App.exitApp(); });

(async () => { await ayarYukle(); anahtarUyari(); gecmisCiz(); })();
