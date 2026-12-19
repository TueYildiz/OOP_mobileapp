Scenario: S4 — Event Ticketing

# Ladin Tickets · Milestone 1

OPP Mobile App M1

## Çalıştırma

Node.js 22.12 veya üzeri bir 22.x sürümüyle proje klasöründe çalıştırın.

```sh
npm install
npm test
npm run typecheck
npm run build
npx ionic serve --no-open
```

## Domain modeli

- `Money` tutarları negatif olmayan tam sayı kuruş olarak saklar. İndirimde
  her biletin indirimli fiyatı half-up yöntemiyle yuvarlanır ve sonra toplanır.
- `SeatId`, bölüm kodu, sıra ve numarayı doğrular. Örnek koltuk kodu `PAR-C12`.
- `SeatRecord.applyTo` bir koltuğun yeni durumunu döndürür. Çağıran kod ilgili
  etkinlik ve koltuğun durumunu sağlar. Satış ve serbest bırakma aynı rezervasyon
  numarasını gerektirir ve serbest bırakma için neden yazılır.
- Zaman damgaları milisaniyedir. Rezervasyona isteğe bağlı son geçerlilik zamanı
  verilirse satışın bu zamandan önce yapılması gerekir. Erken rezervasyon
  eşiği 14 × 24 saat olarak hesaplanır.
- `PricingPolicy`, her hesaplamada bir fiyatlandırma kuralı seçmenizi sağlar.
  Erken rezervasyon ve grup indirimleri ayrı politikalardır.
- `LifecycleDocument`, `Booking` ve `SeatExchange` durum geçişlerini
  ve zaman damgalı durum geçmişini modeller. Rezervasyon ve değişim
  işlemlerinin koltuklarla koordinasyonu sonraki aşamalardadır.

UML v1 için [PlantUML kaynağı](docs/uml/class-diagram-v1.puml) ve
[SVG çıktısı](docs/uml/class-diagram-v1.svg).

## Milestone 2

Katmanlar src/domain, src/application, src/infrastructure ve src/ui altındadır.
F1 başlık, tür veya şehir araması, gösterim detayları, kategori fiyatları ve boş
koltuk sayılarını içerir. F2 koltuk haritası, rezervasyon numarası, kategori
sayımları, koltuk geçmişi, %90 doluluk listesi ve açıklamalı serbest bırakmayı içerir.

TicketingService, repository, Clock ve SalesAlertListener bağımlılıklarını
constructor üzerinden alır. Uygulamada BrowserRepository, testlerde hem
BrowserRepository hem InMemoryRepository kullanılır. localStorage kayıtları
yenileme sonrası korunur. İlk çalıştırmada örnek etkinlikler ve koltuk kayıtları
oluşturulur. Hold/Sale işlemleri servis üzerinden sınanır. M2 arayüzü personelin
Held koltuğu serbest bırakmasını sağlar.

### M2 doğrulaması

60 birim testi başarılı. Aynı servis senaryoları iki repository ile çalıştırılır.
Testlerde sahte saat kullanılır. Depolama kotası hatası, bozuk veri ve başarısız
serbest bırakmada durumun korunması kontrol edilir. TypeScript strict kontrolü
ve üretim derlemesi başarılı.

Tarayıcıda etkinlik arama, gösterim detayları, koltuk haritası, açıklamasız
serbest bırakmanın reddi ve açıklamalı serbest bırakmanın yenileme sonrasında
durum ve geçmişiyle korunması kontrol edildi.

Proje klasöründe npm install, npm test, npm run typecheck, npm run build ve
npx ionic serve --no-open komutlarını çalıştırın. localStorage erişimi kapalıysa
veya kota doluysa işlem kaydedilemeyebilir. UI kayıt hatasını kullanıcıya bildirir.
