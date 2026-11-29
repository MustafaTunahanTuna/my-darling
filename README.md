# Senin İçin Bir Buket

Sevdiğin kişi için adım adım bir çiçek buketi hazırlayıp onu 3B olarak sunan küçük bir web uygulaması.
Çiçekler, ambalaj kağıdı ve kurdele tamamen kodla (prosedürel geometriyle) üretilir; harici model, doku, font ya da ağ isteği yoktur.

**Canlı adres:** https://mustafatunahantuna.github.io/my-darling/

## Çalıştırma

Gerekli: Node.js 20+ (Node 24 ile denendi).

```bash
npm install
npm run dev       # geliştirme sunucusu (http://localhost:5173)
npm run build     # tek dosyalık çıktı: dist/index.html
npm run preview   # derlenmiş sürümü yerelde sunar
```

## Göndermek

`npm run build` sonrası oluşan **`dist/index.html`** tek başına çalışan tek bir dosyadır (tüm kod ve stiller içine gömülüdür).
Çift tıklayıp tarayıcıda açılabilir; internet bağlantısı gerekmez.

İki yol var:

1. **Hazır buketle göndermek (önerilen):** Dosyayı aç, buketi hazırla, sunum ekranında **Paylaş → Hediye dosyası olarak indir**'e tıkla.
   İnen `buket.html` dosyasını gönder. Karşı taraf açtığında "Sana bir buket var" ekranı gelir ve **Aç** ile doğrudan senin buketin görünür.
2. **Boş haliyle göndermek:** `dist/index.html` dosyasını olduğu gibi gönder; karşı taraf kendi buketini hazırlar.

Sayfayı bir sunucuya koyarsan (ör. statik barındırma), **Paylaş → Bağlantıyı kopyala** ile alınan bağlantı (`#b=...`) buketi doğrudan açar.
Seçimler adresin `#` kısmında saklanır; `file://` ile açılan dosyada da çalışır.

## Kullanım

- **Çiçekler:** Kırmızı / pembe / beyaz gül, lale (5 renk), lilyum (beyaz Casablanca, pembe Stargazer, turuncu), papatya, ayçiçeği, lavanta; dolgu olarak cipso ve okaliptüs. Tür başına 0–15, toplam en fazla 40 dal. Buketin altına seçimden bağımsız, otomatik bir yeşil yaprak katmanı eklenir.
- **Düzen:** Ortadaki odak çiçeği; çevresi karışık ya da halkalar halinde.
- **Ambalaj:** Kraft, pudra pembe, krem, gece siyahı; 6 kurdele rengi.
- **Not:** En fazla 200 karakterlik mesaj ve "Kimden" alanı.
- **Sunum:** Sürükleyerek çevir, tekerlek ya da iki parmakla yakınlaştır. "Yeniden oynat" açılış animasyonunu tekrarlar, "Düzenle" seçimlere döner.

## Yapı

```
index.html            ekran iskeleti (açılış, sihirbaz, sunum)
src/main.js           akış, sihirbaz adımları, kart, paylaşım
src/data.js           katalog, varsayılanlar, URL kodlama
src/icons.js          küçük SVG çiçek simgeleri
src/style.css         tasarım
src/three/stage.js    renderer, kamera, ışıklar, parçacıklar, döngü
src/three/bouquet.js  yerleşim (altın açı dağılımı), saplar, büyüme animasyonu
src/three/flowers.js  prosedürel çiçek geometrileri
src/three/wrap.js     ambalaj kağıdı ve fiyonk
src/three/geom.js     taç yaprağı / kurdele / yardımcı geometri
```
