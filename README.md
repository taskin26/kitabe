# Kitabe

Eski yazıları fotoğraftan okuyan Android uygulaması: **Osmanlıca, Latince, Antik Yunanca ve Bizans Yunancası** kitabe, mezar taşı ve belgeler.

Her okumada şunlar gösterilir:
- **Ne anlama geliyor:** günümüz Türkçesiyle
- **Özgün yazı:** kendi alfabesiyle
- **Okunuşu (transkripsiyon):** Latin harfleriyle, isteğe bağlı
- **Açıklama:** ne olduğu, kim için yapıldığı ve Miladi tarih karşılığı
- Okuma güveni ve emin olunamayan yerler; sonuç sesli dinlenebilir

**İndir:** [Releases](../../releases/latest) → `Kitabe.apk`

## Kurulum
1. APK'yı indirip kurun.
2. https://aistudio.google.com adresinden bir **Gemini API anahtarı** alın (AQ. ya da AIza ile başlar).
3. Uygulamada sağ üstteki ⚙ **Ayarlar**'a anahtarı yapıştırın ve **Bağlantıyı dene** düğmesine basın.

Anahtar yalnızca telefonda saklanır. Okumalar doğrudan Google Gemini'ye gönderilir, başka bir sunucu kullanılmaz.

> Okumalar yapay zekâ ile yapılır ve hata içerebilir. Bu risk özellikle el yazısı ve aşınmış taşlarda yüksektir. Önemli belgeler için bir uzmana danışın.

## Geliştirici notları
- Arayüz: `src/` (Vite + saf JavaScript). Android: Capacitor, `android/`. Kamera: `@capacitor/camera`. Ses: `@capacitor-community/text-to-speech`.
- Model adı Ayarlar'dan değiştirilebilir (varsayılan `gemini-3.8-flash`).
- Her `main` gönderiminde GitHub Actions APK'yı derler. İmzalı sürüm için `KEYSTORE_PASSWORD` gizli değeri gerekir (anahtar: `keystore/kitabe.jks`, takma ad `kitabe`).
