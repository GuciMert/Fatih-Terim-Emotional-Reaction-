# Açık notlar

Biriktirip toplu çözmek için. Bir maddeyi hallederken altına ne yaptığını yaz,
sonra sil.

## Karara bağlanmamış

**Kahkaha hangi ifade sayılmalı?** Kahkaha hem ağzı açıyor hem gülümsetiyor,
öncelik sırasında ağız açma önde olduğu için bağıran Terim geliyor. Gülümseme
gelmesi daha doğru olabilir. `config/reactions.ts` içinde iki `priority`
değerini takas etmek bir saniyelik iş, hangisinin doğru olduğuna karar
veremedim.

**Fotoğraf geri bildirim paneli.** Uygulamanın içinden "bu fotoğraf bu ifadeye
uymuyor" demek, havuzdan düşürmek veya başka ifadeye taşımak. Panel sonunda
yeni `reactions.ts` içeriğini verir, kopyalayıp yapıştırırsın. Tasarlanmadı.

**Uygulamanın hissiyatı.** Tepkiler arası geçişin sertliği, aynı meme
yazısının her seferinde tekrarı, nötre dönüşün aniliği. Konuşuldu, somut bir
karara bağlanmadı.

**Geri gelecek jestler.** Parmak sallama, para işareti, dil çıkarma, şüpheci
bakış ve telefon + sinir birleşimi, fotoğrafları arşivden düştüğü için
çıkarıldı. Detector'ların kodu git geçmişinde duruyor; uygun bir kare bulunca
geri almak, dosyayı geri koyup `detectors/index.ts` listesine ve
`config/reactions.ts` içine birer satır eklemekten ibaret.

## Çözülenler

**Arşiv 19 fotoğrafa indi.** Tepki sayısı 19'dan 13'e, detector sayısı 14'ten
10'a düştü. Fotoğrafı olmayan tepki yer tutucu gösteriyordu, onun yerine
tepkinin kendisi kaldırıldı. Kalan 19 fotoğraf tek seferde yeniden üretildi.

**Kazananı seçme mantığı bozuktu.** Öncelik sırası mutlaktı ve her tepkinin
önceliği farklı olduğu için skora hiç bakılmıyordu. Eşiğini zar zor geçen bir
surat buruşturma, 0.95'lik bir gülümsemeyi her seferinde yeniyordu. Artık
eşiğini en çok aşan kazanıyor, öncelik sadece yakın skorları ayırıyor.

**Çizilen noktalar ölçülen noktalar değildi.** Overlay'in kendi kontur
listeleri vardı; ağız halkasında, ağzın açık olup olmadığını tanımlayan 13 ve
14 numaralı noktalar hiç yoktu. Şimdi tek kaynak var (`EXPRESSION_SPANS`), her
ifade kendi ölçüm çizgilerini tanımlıyor ve ekranda o an kazanan ifadenin
çizgileri parlıyor. `npm run selftest` ikisinin ayrışmasını engelliyor.

**Model yüklenemeyince ekranda `[object Event]` yazıyordu.** MediaPipe ağ
hatasında Error değil DOM Event fırlatıyor. Artık anlamlı mesaj yoksa hiç
yazmıyor.

**Dilin görünmediği ve haber manşeti olan kareler.** `tongue-out` ve
`surprised-2` arşivden düştü, mesele kendiliğinden kapandı.

## Fotoğraf eklerken

    python scripts/make-reaction-photos.py <hedef klasör>
    python scripts/find-similar-photos.py

İlki 1200x900'e çeviriyor, ikincisi havuza kopya girmesini engelliyor.
Varsayılan eşik %90. Bu kontrol, aynı karenin iki farklı boyutta kaydedilmiş
hâli gülümseme havuzuna iki kez girdiği için yazıldı; o çift %99.6
benzerlikteydi ve byte hash'leri farklı olduğu için gözden kaçmıştı.

`npm run selftest` de config ile klasörün birbirini tuttuğunu kontrol ediyor:
eşi olmayan dosya yolu hata, kimsenin göstermediği dosya uyarı.
