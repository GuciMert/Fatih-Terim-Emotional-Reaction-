# Fatih Terim Reaction Cam

Kameraya suratını yapıyorsun, karşına ilgili Fatih Terim fotoğrafı düşüyor. Dudağını büzersen kalem tutup düşünen Terim, OK işareti yaparsan altını çizen Terim, elini kapatıp kulağına götürürsen telsizdeki Terim.

Eğlenceli bir fikir, ve içinden beklediğimden çok daha ilginç bir mühendislik problemi çıktı.

## Duygu tanıma kullanmama kararı

İlk refleks "yüz ifadesi sınıflandırma modeli bul, kızgın/mutlu/şaşkın etiketi al, ona göre resim göster" olurdu. Bunu yapmadım.

Sebebi şu: o modeller hata yaptığında nedenini anlayamıyorsun. "Model yüzümü kızgın sandı" diye bir çıktıyla karşılaşınca elinde debug edecek bir şey olmuyor. Üstelik ben zaten duygu istemiyorum. Ağzımı açmam kızgın olduğum anlamına gelmiyor, sadece ağzımı açtığım anlamına geliyor.

Onun yerine somut hareketi ölçtüm. Ağız genişliği yüzde kaç azaldı. Kaş kaç birim yükseldi. İşaret parmağı son 1.2 saniyede kaç kez yön değiştirdi. Bir ifade tetiklenmediğinde debug panelini açıp skorun kaça çıktığını sayı olarak görüyorum. Hata ayıklanabilir bir sistem, kara kutu değil.

MediaPipe Face Landmarker 478 landmark noktasının yanında 52 tane de blendshape skoru döndürüyor: `mouthPucker`, `jawOpen`, `browDownLeft`, `noseSneerRight` gibi. Bunlar duygu sınıflandırması değil, her biri tek bir kas hareketini ölçüyor. Yani felsefeye uyuyorlar ama elle yazılmış oranlardan çok daha dayanıklılar, çünkü Google onları binlerce farklı yüzle eğitmiş.

Sonunda ikisini birden kullandım. Her detector iki bağımsız skor üretiyor, biri blendshape'ten biri kendi geometrimden, ve bir slider ikisi arasında geçiş yapıyor. Varsayılan 0.6, yani blendshape'e biraz daha güveniyorum. Bunun asıl faydası şu: bir ifade çalışmadığında ağırlığı sıfıra çekip sorunun hangi tarafta olduğunu anlayabiliyorum.

## Neler algılanıyor

Yüzden beş şey: dudak büzme, ağız açma, gülümseme, iki kaş birden kalkması, surat buruşturma.

Elden beş şey: işaret parmağı uzatma, OK işareti, eli kapatıp yüze yaklaştırma, başparmak yukarı, açık avuç.

Bir de klavyeden çıkan iki fotoğraf var. Bir mimiğe değil bir ana karşılık geliyorlar, o yüzden onları suratla tetiklemeye çalışmak zorlama olurdu.

Bu arada MediaPipe telefonu görmüyor. Elindeki nesneden haberi bile yok. Telefon tutmayı, elin kavradığı ve yüze yakın olduğu poz olarak tanımladım. Mesafe göze ve ağza olan uzaklığın küçüğü, çünkü telefon kulağa gider ama telsiz ağza gider.

Liste bir ara daha uzundu: parmak sallama, para işareti, dil çıkarma, şüpheci bakış ve "telefon tutarken bağırmak" birleşimi de vardı. Karşılık gelen fotoğraflar arşivden düşünce o tepkileri de çıkardım, çünkü fotoğrafsız bir tepki ekranda sadece yer tutucu gösteriyor. Kodları git geçmişinde duruyor.

## Çarptığım iki duvar

**Normalize koordinatlar kare değil.** MediaPipe landmark'ları iki eksende de 0 ile 1 arasında veriyor. Ben de saf saf aralarındaki mesafeyi hesapladım. 640x480 bir görüntüde bir x birimi 1.33 y birimi ediyormuş, yani tüm yatay mesafelerim ezikti. Ağız genişliği ölçümü sistematik olarak yanlış çıkıyordu ve fark etmesi zaman aldı çünkü sonuç "biraz tuhaf" görünüyordu, açıkça bozuk değil. Ölçüm öncesi x'i en boy oranıyla çarpmak yetti.

**Kafanı yana yatırınca kaşın kalkmış görünüyor.** Dikey mesafe ölçüyorsan ve yüz dönmüşse, ölçtüğün şey artık dikey değil. Ölçümden önce yüzü göz hattına göre döndürüp dikleştirdim. Aynı düzeltme gülümseme algılamayı da kurtardı, çünkü ağız köşesinin yükselmesi de dikey bir ölçüm.

## Ölçü birimi olarak göz aralığı

Her mesafe göz dış köşeleri arasındaki uzaklığa bölünüyor.

Bu mesafe surat yaparken neredeyse hiç değişmiyor. Ağzını açabilirsin, kaşını kaldırabilirsin, gözlerini kısabilirsin, gözlerinin dış köşeleri arasındaki mesafe aynı kalır. Kameraya yaklaşınca büyür ama zaten her şey onunla birlikte büyüyor, oran sabit kalıyor.

Elde aynı işi bilek ile orta parmak eklemi arası yapıyor. Elin en az bükülen yeri orası.

## Çıkardığım parmak sallama

Bu, projedeki tek "hafızalı" detector'dı ve en zevkli olanıydı. Karşılık geldiği fotoğraf arşivden düştüğü için artık kodda değil, ama anlattığı şey durmaya değer.

İlk denemem hareket miktarına bakmaktı. Berbat çalıştı, çünkü elimi kameranın önünden bir kez geçirmek de büyük hareket üretiyor. Sallama hareket miktarı değil, **yön değişimi**.

Şu an parmak ucunun x konumunu el boyuna bölüp bir halka tampona yazıyorum, sonra son 1.2 saniyedeki yön değişimlerini sayıyorum. Sağa gitti, sola döndü, tekrar sağa gitti: iki değişim, sallama var. Tek yönde süpürme: sıfır değişim, sallama yok.

Gürültü elemesi üç katmanda. Ölü bölge var, yani genliğin yarısından küçük hareket hiç yön sayılmıyor, landmark titremesi bu şekilde eleniyor. Zaman penceresi var, yavaş yavaş sürüklenmek birikip sallamaya dönüşemiyor. Bir de parmağın uzatılmış olma şartı var.

Testlerde bu iki durumu ayrı ayrı doğrulamıştım: sağ-sol-sağ süpürme tetikliyor, tek yönlü süpürme tetiklemiyor. Geri gelmesi gerekirse iş, dosyayı geçmişten çıkarıp `detectors/index.ts` listesine bir satır eklemekten ibaret; ölçüm tarafında kaldırdığım hiçbir şey yok, parmak ucunun hızı hâlâ hesaplanıyor ve debug panelinde duruyor.

## Kurulum

Node.js 20 veya üstü gerekiyor.

```bash
npm install
npm run dev
```

`http://localhost:5173` açılır ve kamera izni ister.

Kamera erişimi sadece güvenli bağlamda çalışıyor. `localhost` güvenli sayıldığı için geliştirmede sorun yok, ama siteyi ağdaki başka bir cihazdan IP ile açarsan tarayıcı kamerayı vermez, HTTPS ister.

## Tek tıkla açmak

**`docs/index.html` dosyasına çift tıkla.** Kurulum, terminal, Node gerekmiyor.

Kökteki `index.html` başka bir şey: Vite'ın kaynak şablonu, `.tsx` dosyalarını çağırıyor ve tarayıcı onları kendi başına çalıştıramıyor. Çift tıklarsan boş siyah sayfa görürsün. Çalışan uygulama `docs/` içinde.

O dosya tek başına bütün uygulama: JavaScript, CSS ve 19 fotoğrafın hepsi içinde, yanında hiçbir klasör gerekmiyor. İstediğin yere kopyala, maille gönder, masaüstüne at, çift tıkla açılır.

Neden böyle: `file://` üzerinden açılan bir sayfanın yanındaki modül dosyasını çekmesine tarayıcı izin vermiyor, normal bir Vite build'i bu yüzden çift tıklayınca boş ekran veriyor. Gömülü kodun çekecek bir şeyi yok. Fotoğraflar da aynı sebeple içeride: yanında klasör isteyen bir dosya, biri sadece dosyayı kopyaladığı an bozuluyor. `docs/` her `npm run build` ile yeniden üretiliyor ve repoya bilerek dahil.

Chrome `file://` adreslerini güvenli bağlam sayar, yani kamera izni çıkıyor; tek farkı izni hatırlayamaması, her açılışta tekrar sorması. MediaPipe modelleri CDN'den indiği için internet gerekiyor.

Aynı klasör GitHub Pages ile canlı site olarak da yayınlanabiliyor: repo → **Settings** → **Pages** → Branch `main`, klasör `/docs` → **Save**. Birkaç dakika sonra `https://KULLANICI.github.io/REPO/` adresinde açılıyor, HTTPS olduğu için kamera orada da çalışıyor.

Algılama matematiğinin kendi kendini test etmesi için (kamera gerekmiyor):

```bash
npm run selftest
```

Sentetik landmark'larla 50 kontrol çalıştırıyor. Yüzü büyütünce ölçümlerin sabit kaldığını, kafayı yatırınca kaş yüksekliğinin değişmediğini, sallama algılamanın doğru şeyi saydığını ve önceliklerin doğru sırayla ezildiğini doğruluyor. İşaret hatası ve bozuk normalizasyon gibi sinsi hatalar için yazdım.

## Fotoğraflar

`public/reactions/` klasöründe, eşleştirmeler o klasördeki README'de listeli.

Bir ifade birden fazla fotoğraf tutabiliyor. Dudak büzme üç tane tutuyor mesela; her büzdüğünde havuzdan biri geliyor. Seçim, tepkinin başlama zamanına göre yapılıyor, `Math.random` ile değil, yoksa React her yeniden çizimde fotoğrafı elinden alırdı. Aynı tetiklemede aynı fotoğraf, yeni tetiklemede yeni zar.

Bazı fotoğraflar bir mimiğe değil bir ana karşılık geliyor. `baybay` ve `alikoc` bunlar; sadece klavyeden çıkıyorlar.

Eşleştirmeleri bir kez tek tek gözden geçirdim ve üçünün yanlış yerde olduğunu gördüm. Biri açık avuç yapıyordu ama şüpheci havuzundaydı, biri dudağını aşağı büküyordu ama sakin havuzundaydı, bir de gülümseme havuzundaki iki fotoğraf aynı kareymiş, sadece farklı boyutta kaydedilmiş. Dosya adından tahmin etmenin bedeli.

Eksik dosya uygulamayı bozmuyor. O ifade tetiklendiğinde fotoğraf yerine ifadenin adını ve beklenen dosya yolunu gösteren bir yer tutucu çıkıyor, yani hiç fotoğraf eklemeden de çalıştırıp deneyebilirsin.

Uygulama fotoğrafların içeriğini bilmiyor. Sadece "şu ifade tetiklendi, şu dosyayı göster" diyor. Dosyaları istediğin zaman değiştirebilirsin, sayfayı yenilemen yeter.

Dosya adlarını, önceliği veya meme yazılarını değiştirmek için tek yer var: `src/config/reactions.ts`.

## Kalibrasyon

Bunu atlama. Uygulamanın kalitesi büyük ölçüde buna bağlı.

Kaş yüksekliği, ağız genişliği ve göz açıklığı insandan insana ciddi biçimde değişiyor. Bazı yüzler nötr hâlde 0.15 birimde duruyor, bazıları 0.28'de. Mutlak bir eşik yazmak bu yüzden anlamsız.

Kameraya doğal ifadenle bak, <kbd>C</kbd> tuşuna bas, iki saniye öylece dur. Ölçüm tek kareden değil ortalamadan alınıyor, yoksa göz kırptığın an nötr yüzün olarak kaydedilir ve surat buruşturma detector'ı sürekli tetiklenir. Bunu bir kez yaşadım.

Sonuç `localStorage`'a kaydediliyor, ertesi açılışta hazır geliyor.

Kalibrasyondan sonra blendshape skorları da senin nötr yüzüne göre yeniden ölçekleniyor. Bazı insanlar hiçbir şey yapmadan 0.12 `mouthPucker` veriyor, bu düzeltme onu sıfırlıyor.

## Ayar

<kbd>D</kbd> ile debug panelini aç. Solda her detector'ın anlık skoru ve eşik çizgisi, ortada canlı slider'lar var. Değiştirdiğin an bir sonraki karede etkili oluyor.

Ayar akışı basit. İfadeyi yap, skorun tepe değerine bak, eşiği onun biraz altına çek. Sonra nötr dur ve skorun eşiğin altında kaldığından emin ol.

Beğendiğin değerleri `src/config/thresholds.ts` içine yaz, panel kalıcı değil.

Zamanlama ayarları da aynı dosyada. `detectionFrames` bir ifadenin kaç kare üst üste kazanması gerektiğini söylüyor, varsayılan 4. Bu olmadan resim her karede değişiyor ve göz alıyor. `cooldownMs` iki tepki arası minimum boşluk, `holdMs` fotoğrafın ekranda kalma süresi.

## Kısayollar

<kbd>D</kbd> debug, <kbd>C</kbd> kalibrasyon, <kbd>M</kbd> meme modu, <kbd>R</kbd> sıfırla, <kbd>F</kbd> tam ekran, <kbd>T</kbd> test modu, <kbd>G</kbd> yüz örgüsü.

<kbd>D</kbd> açıkken kamera üstünde ölçüm noktaları görünüyor, <kbd>G</kbd> bunun üstüne MediaPipe'ın tam üçgen ağını ekliyor.

<kbd>X</kbd> ve <kbd>K</kbd> her zaman çalışıyor. Bu iki fotoğrafı izleyen hiçbir detector yok, çünkü bir mimiğe değil bir ana karşılık geliyorlar. Tuş tek yolları.

Test modundayken <kbd>1</kbd>–<kbd>6</kbd>, <kbd>9</kbd> ve <kbd>Q</kbd> <kbd>E</kbd> <kbd>A</kbd> <kbd>S</kbd> kalan ifadeleri elle tetikliyor. Test modunu kamera olmadan görselleri kontrol etmek için ekledim. Her seferinde suratımı yapmak zorunda kalmadan resim düzenini denemek işe yaradı.

Tam ekranda kamera küçülüp köşeye geçiyor, fotoğraf ekranı kaplıyor. Yayın açıkken kullanmak için.

## Mimari

```
src/
  config/      reactions.ts, thresholds.ts, models.ts
  utils/       landmark indeksleri, geometri, yumuşatma, çizim
  detectors/   her ifade için bir dosya
  engine/      ReactionEngine.ts, calibration.ts
  hooks/       kamera, iki model, ana döngü, kısayollar
  components/  arayüz
```

En önemli kural şu: detector'lar ekrandaki fotoğrafa hiç dokunmuyor. Sadece `{ name, active, score }` döndürüyorlar. Neyin gösterileceğine tek bir yerde `ReactionEngine` karar veriyor.

Bunu ilk versiyonda yapmamıştım ve altı detector aynı `<img>` etiketi üzerinde kavga ediyordu. Sonuç, hangi ifadenin ne zaman kazandığını kimsenin bilemediği bir karmaşaydı. Kararı tek yere toplayınca öncelik, kararlılık ve bekleme mantığının hepsi otuz satırlık okunabilir bir dosyaya sığdı.

Yeni ifade eklemek üç adım: detector dosyasını yaz, `detectors/index.ts` listesine ekle, `config/reactions.ts` içine kayıt gir.

Kazananı seçme mantığı bir süre bozuktu ve bulması zor oldu. Öncelik sırası mutlaktı, her tepkinin önceliği de farklı olduğu için skora hiç bakılmıyordu. Yani eşiğini zar zor geçen bir surat buruşturma, 0.95 skorlu bir gülümsemeyi her seferinde yeniyordu. Dışarıdan bakınca uygulama rastgele tahmin ediyor gibi görünüyordu. Şimdi kazanan, kendi eşiğini en çok aşan detector; öncelik sadece skorlar birbirine yakınken devreye giriyor.

## Çizgiler neyi gösteriyor

`EXPRESSION_SPANS` içinde her ifade, kendisini tanımlayan ölçüm çizgilerini bildiriyor. Ağız açma için üst ve alt iç dudak arası, kaş kaldırma için kaş ile göz kapağı arası, ve böyle devam.

Bu liste iki işi birden görüyor: detector'lar bu mesafeleri ölçüyor, overlay de aynı çizgileri çiziyor. O an hangi ifade kazanıyorsa onun çizgileri amber yanıyor, kesikli göz köşesi çizgisi ise her zaman ekranda, çünkü diğer her ölçüm ona bölünüyor.

Önceden overlay'in kendi kontur listeleri vardı. Doğru görünüyorlardı ama başka noktalardı: ağız halkasında, ağzın açık olup olmadığını tanımlayan 13 ve 14 numaralı noktalar yoktu. Çizime bakıp sayıya bakmamış oluyordun. `npm run selftest` artık ikisinin ayrışmasını engelliyor.

Ana döngü tek bir `requestAnimationFrame` içinde. Her kare React state'i güncellemek bütün ağacı yeniden çizdiriyordu ve bu, çıkarımın kendisinden pahalıya geliyordu. Şimdi kare başına veriler ref'lerde tutuluyor, React state'i sadece tepki değiştiğinde ve saniyede on kez telemetri için yazılıyor.

## Arayüz

Yön: gece, ışıklar yanmış, kenar çizgisinden bakıyorsun. Zeminler koyu ama sıcak, bir tribünün gece rengi; her karanlık arayüzün otomatik olarak düştüğü soğuk gri değil.

Sayfada sadece iki parlak renk var, projektör sarısı ve kart kırmızısı. İkisi de butonlara, kenarlıklara, etiketlere dağılmıyor. Üç yerde çıkıyor ve her üçünde de aynı şeyi söylüyorlar: başlığın altındaki kenar çizgisi, canlı kamera karesinin köşesi, ve skorbordun sol kenarı. Sarı-kırmızı atkı şeridi sert geçişli, karışmıyor.

Skorbord okunuşu bir şey algılandığında sarıya dönüyor, nötrde dönmüyor. Renk bir sinyal, süs değil.

Geri kalan her şey tek bir sıcak rampanın basamakları. Çünkü ekrandaki en yüksek sesli şey Terim'in fotoğrafı olmalı; arayüz onunla yarışırsa ikisi de kaybediyor.

## Nerede tökezliyor

Kafa dönüşü ölçümünü bir süre yanlış yaptım. Sıfır noktası olarak tam simetrik, tam karşıya bakan bir yüz varsayıyordum. Öyle bir yüz yok ve öyle duran bir kamera da yok, dolayısıyla herkes daha hiçbir şey yapmadan ceza yiyordu. Şimdi kendi kalibre ettiğin nötr poza göre ölçülüyor.

Kahkaha ağız açmayı tetikliyor, gülümsemeyi değil. Çünkü kahkaha ikisini birden yapıyor ve öncelik sırasında ağız açma önde. Doğru davranış ne olmalı, hâlâ emin değilim. `reactions.ts` içinde iki önceliği yer değiştirmek bir saniyelik iş, ama hangisinin daha doğru olduğuna karar veremedim.

Gözlük yansıma yaptığında göz açıklığı ölçümü bozuluyor ve surat buruşturma skoru düşüyor. Işık açısıyla ilgili, kodla çözülecek bir şey değil.

El modeli, parmakların üst üste bindiği çok eğik açılarda zorlanıyor. Eli kameraya doğru çevirip avuç içini göstermek tam olarak o açı oluyor.

Asıl sınır kod değil, arşiv. Elimde 19 fotoğraf var ve tepki sayısını onlar belirliyor; iyi bir kare bulduğum gün tepki de geri geliyor. Açık maddeleri `NOTES.md` içinde tutuyorum.

## Sorun giderme

**Kamera izni reddedildi.** Adres çubuğundaki kamera simgesine tıkla, izin ver, sayfayı yenile.

**"Kamera başka bir uygulama tarafından kullanılıyor."** Zoom, Meet veya OBS açıksa kapat. Windows'ta bazı sanal kamera sürücüleri de kilitliyor.

**Model yüklenmiyor.** Modeller Google CDN'inden iniyor. Ağ engelliyorsa iki `.task` dosyasını ve `node_modules/@mediapipe/tasks-vision/wasm` klasörünü `public/` altına kopyala, `src/config/models.ts` içindeki üç yolu yerele çevir. Dosyanın içinde nasıl yapılacağı yazılı.

**FPS düşük.** `thresholds.ts` içinde `faceFps` değerini 15'e, `handFps` değerini 10'a düşür. Debug panelini kapatmak da yardım ediyor, çünkü landmark çizimi her karede canvas'a yüzlerce nokta basıyor.

**İfade çok kolay tetikleniyor.** Önce kalibrasyonu yenile, büyük ihtimalle nötr yüzün yanlış ölçülmüş. Sonra eşiği yükselt ve `detectionFrames` değerini 6 ile 8 arasına çıkar.

**İfade hiç tetiklenmiyor.** Debug panelini aç ve o ifadeyi yaparken skorun ne kadar çıktığına bak. Yükseliyor ama eşiği geçmiyorsa eşiği düşür. Hiç kıpırdamıyorsa `blendshapeWeight` değerini 0'a çekip dene, sorun blendshape tarafındaysa geometri hâlâ çalışır. Öncelik sırasını da kontrol et, düşük öncelikli bir ifade o an daha yüksek öncelikli biri aktifken ekrana gelmez.

## Kullanılanlar

React, TypeScript, Vite, MediaPipe Tasks Vision. Sunucu yok, veritabanı yok, bağımlılık listesi kısa.

Görüntü işlemenin tamamı tarayıcıda. Hiçbir kare kaydedilmiyor, hiçbir yere gönderilmiyor, kimlik tanıma yapılmıyor. Sunucu yazmadım çünkü gerek yoktu, ama olsaydı bile yazmazdım. Kimsenin webcam görüntüsü benim makinemden geçmesin.

## Lisans

Kod MIT lisanslı, `LICENSE` dosyasında. Fotoğraflar bu lisansa dahil değil: basında yayımlanmış kareler, hakları sahiplerine ait, burada kişisel ve eğitim amaçlı bir demo için duruyorlar. Projeyi kendin kullanacaksan `public/reactions/` içini kendi fotoğraflarınla değiştir.
