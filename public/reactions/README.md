# Reaction images

19 fotoğraf, 13 tepki. Bazı tepkiler birden fazla fotoğraf tutuyor ve her
tetiklendiğinde havuzdan biri seçiliyor, üst üste aynısı gelmeyecek şekilde.

## Tek fotoğraflı

| Dosya              | Kaynak               | Tetikleyen                    |
| ------------------ | -------------------- | ----------------------------- |
| `neutral.jpg`      | NormalTerim          | Hiçbir şey yapmamak           |
| `face-scrunch.jpg` | ÜzgünTerim           | Surat buruşturma              |
| `surprised.jpg`    | ŞaşkınTerim          | İki kaşı birden kaldırma      |
| `finger-point.jpg` | ParmakTerim          | İşaret parmağı uzatma         |
| `ok-sign.jpg`      | AltınıÇizenTerim     | OK işareti                    |
| `thumbs-up.jpg`    | BravoTerim           | Başparmak yukarı              |
| `phone-hold.jpg`   | TelsizTerim          | Eli kapatıp yüze yaklaştırma  |
| `baybay.jpg`       | BaybayTerim          | <kbd>X</kbd> tuşu             |
| `alikoc.jpg`       | havayabakanailkoç    | <kbd>K</kbd> tuşu             |

## Havuzlu

| İfade        | Dosyalar          | Kaynaklar                                        |
| ------------ | ----------------- | ------------------------------------------------ |
| Dudak büzme  | `lip-pucker-1..3` | DudakBüzen, Hmmmm, KalemTutan                    |
| Ağız açma    | `mouth-open-1..2` | Sinirli, Bağıran                                 |
| Gülümseme    | `smile-1..2`      | Mutlu, Gururlu                                   |
| Açık avuç    | `open-palm-1..3`  | birelhavada, Kabullenemeyen, kollarıaçık         |

## Nasıl üretildiler

Hepsi 1200x900 (4:3), `scripts/make-reaction-photos.py` ile. Orijinali 4:3
olmayan fotoğraflar kırpılmadı; tamamı sığdırıldı ve arkalarına kendilerinin
bulanık, büyütülmüş bir kopyası kondu, böylece siyah bant yerine kendi
renkleri kalıyor.

Beşi telefon ekran görüntüsüydü ve altlarında Safari adres çubuğu vardı.
Çubuğun kendisi düz değil, içinde yazı var; ama hemen üstündeki ince ayraç
şeridi düz, yani yatay varyansı neredeyse sıfır. Fotoğrafın hiçbir yerinde
öyle bir satır olmadığı için kesme çizgisi orası. Hangi dosyaların test
edileceği script'in içinde listeli, çünkü aynı test koyu fotoğrafların düz
bantlarında da tetikleniyordu.

## Tek Terim olmayan kare

`alikoc.jpg` Fatih Terim değil, Ali Koç. Yukarı bakıyor ve bunun karşılığı
olan bir mimik yok, o yüzden detector'ı da yok: sadece <kbd>K</kbd> ile
çıkıyor. İstemezsen `src/config/reactions.ts` içindeki `alikoc` kaydını sil,
başka hiçbir yeri etkilemez. `baybay.jpg` de aynı sebeple <kbd>X</kbd>'te.

## Değiştirmek istersen

Dosyanın üzerine istediğini yaz, adı aynı kalsın. Uygulama fotoğrafın içeriğini
bilmiyor, sadece dosya adına bakıyor. `npm run dev` açıksa sayfayı yenilemen
yeterli; çift tıklanan `docs/index.html` ise fotoğrafları içinde taşıdığı için
değişikliği görmek üzere bir kez `npm run build` gerekiyor.

Havuza fotoğraf eklemek veya çıkarmak için `src/config/reactions.ts` içindeki
`images` dizisini düzenle. `npm run selftest` sonunda config ile klasörün
birbirini tuttuğunu kontrol ediyor: eşi olmayan bir yol hata veriyor, kimsenin
göstermediği bir dosya uyarı veriyor.
