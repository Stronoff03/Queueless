<div align="center">
  <img src="packages/design-tokens/assets/logo.png" alt="QueueLess logosu" width="104" />
  <h1>QueueLess</h1>
  <p><strong>Sırada bekleme, sıranı cebinden takip et.</strong></p>
  <p>Fırın, berber, klinik, kafe ve servisler için uygulama indirmeden QR ile sıraya girme, canlı bekleme süresi, randevu ve isteğe bağlı TV ekranı platformu.</p>

  <p>
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
    <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white" alt="Fastify 5" />
    <img src="https://img.shields.io/badge/Socket.IO-4-010101?style=flat-square&logo=socketdotio&logoColor=white" alt="Socket.IO 4" />
    <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
    <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 6" />
    <img src="https://img.shields.io/badge/Expo-53-000020?style=flat-square&logo=expo&logoColor=white" alt="Expo 53" />
  </p>
</div>

---

## İçindekiler

- [QueueLess nedir?](#queueless-nedir)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Özellikler](#özellikler)
- [Arayüz ve animasyonlar](#arayüz-ve-animasyonlar)
- [Mimari](#mimari)
- [Teknolojiler](#teknolojiler)
- [Kurulum](#kurulum)
- [Demo hesapları](#demo-hesapları)
- [Ortam değişkenleri](#ortam-değişkenleri)
- [Test ve derleme](#test-ve-derleme)
- [Dal düzeni](#dal-düzeni)
- [Ekip](#ekip)

---

## QueueLess nedir?

Bir fırının, berberin ya da kliniğin önünde beklemek yerine, müşteri **kapıdaki QR kodu okutur, adını yazar ve bilet numarasını alır**. Uygulama indirmesi ya da hesap açması gerekmez. Sıra yaklaştıkça telefonundaki bilet canlı olarak güncellenir; sırası gelince işletmeye gelir.

İşletme tarafında tek bir panelden sıradakini çağırma, öncelik verme, randevu saatleri, ürün ve stok, indirim kuponları, analitik ve QR afişi yönetilir. İsteyen işletme bekleme alanındaki bir TV'yi ya da girişteki bir tableti 6 karakterli bir kodla sisteme bağlar.

Proje bir **TypeScript monorepo**'sudur: web (Next.js), mobil (Expo), API (Fastify + Socket.IO) ve bunların ortak kullandığı paketler tek depoda durur.

---

## Ekran görüntüleri

> Görüntüler yerel geliştirme ortamında, seed ile gelen demo verisiyle ve karanlık temada alınmıştır.

### Ana sayfa

Başlık kelime kelime aşağıdan yukarı çıkarak belirir. Kategori kısayolları, arama ve açık işletmelerin listesi aynı ekrandadır.

![QueueLess ana sayfa](docs/screenshots/web-home.png)

### İşletme sayfası

Fotoğraf, puan, adres, sıradaki kişi sayısı, menü ve hizmetler, kupon kodu ve ödeme tercihiyle birlikte sıraya girme kutusu.

![İşletme sayfası](docs/screenshots/web-business-detail.png)

### QR ile sıraya girme ve canlı bilet

Müşteri kapıdaki QR kodu okutur, adını yazar, isterse ürün seçer ve sıraya girer. Bilet ekranı mekanik bir numaratör gibi çalışır ve durum değiştikçe kendiliğinden güncellenir.

| QR katılım formu (`/q/[slug]`) | Canlı bilet |
| :---: | :---: |
| <img src="docs/screenshots/web-qr-join.png" alt="QR katılım formu" width="320" /> | <img src="docs/screenshots/web-live-ticket.png" alt="Canlı bilet" width="320" /> |

### Randevu alma

Hizmet seçimi ve o günün müsait saatleri (`/a/[slug]`).

![Randevu alma](docs/screenshots/web-appointment.png)

### İşletme paneli

Bekleyenler, hizmettekiler, tek tıkla "Sıradakini çağır", öncelik verme, iptal ve gelmedi işaretleme.

![İşletme paneli](docs/screenshots/web-business-panel.png)

### Analitik

Son 30 günün tamamlanan bilet, gelmeyen oranı, ciro ve net kâr özetleri; saatlik yoğunluk grafiği ve CSV dışa aktarım.

![Analitik](docs/screenshots/web-business-analytics.png)

### TV / bekleme salonu ekranı

İşletme açarsa bekleme alanındaki TV'de çağrılan numaralar, sıradakiler, tahmini süreler ve sıraya girmek için bir QR kod gösterilir. Çağrı geldiğinde zil çalar ve numara Türkçe sesli okunur.

![TV ekranı](docs/screenshots/web-kiosk-tv.png)

### Platform yönetimi

İşletme onayları, askıya alma, kategori ekleme ve genel sistem özeti.

![Yönetim paneli](docs/screenshots/web-admin.png)

### Mobil uygulama (Expo)

| QR katılım formu | Canlı bilet |
| :---: | :---: |
| <img src="docs/screenshots/android-qr-form.png" alt="Android QR katılım formu" width="320" /> | <img src="docs/screenshots/android-live-ticket.png" alt="Android canlı bilet" width="320" /> |

### Tasarım sistemi (Figma)

Renk, boşluk ve köşe değişkenlerine bağlı açık ve koyu tema tasarım sistemi: [QueueLess Figma tasarım sistemi](https://www.figma.com/design/bT4fdffZ8jiMKfI5LP79jd)

![Figma tasarım sistemi](docs/screenshots/figma-design-system.png)

---

## Özellikler

### Müşteri

- **Uygulamasız sıra ve randevu.** `/q/[slug]` ile sıraya girme, `/a/[slug]` ile randevu alma. Hesap gerekmez; misafire imzalı bir `guestToken` verilir ve bu token yalnızca kendi biletini görmesine, varışını onaylamasına ve iptal etmesine izin verir.
- **Gerçeğe yakın bekleme süresi.** Tahmin, son günlerin gerçek hizmet sürelerinin üstel hareketli ortalamasından (EMA), sepetteki ürünlerin hazırlanma sürelerinden ve açık gişe sayısından hesaplanır (`packages/shared/src/eta.ts`).
- **Canlı bilet.** Socket.IO ile sıra değiştikçe bilet, önündeki kişi sayısı ve durum (sırada, yaklaşıyor, çağrıldı, tamamlandı) anında güncellenir.
- **Konum doğrulamalı "Geldim".** İşletme açarsa müşteri ancak işletmenin belirlenen yarıçapı içindeyken varışını onaylayabilir (Haversine mesafe hesabı).
- **Ön sipariş ve kupon.** Sıraya girerken ürün ya da hizmet seçme, kupon kodu uygulama, işletmede ödeme ya da ön ödeme seçimi.
- **Hesabım.** Aktif biletler, geçmiş ziyaretler, bildirimler, işletmeyle mesajlaşma ve tamamlanan ziyaretlere yıldızlı değerlendirme.

### İşletme paneli (`/business`)

- **Canlı sıra yönetimi.** Sıradakini çağırma, belirli bir bileti çağırma, VIP / acil önceliği, sırayı duraklatma, açma ve kapama, "Tamamla" ve "Gelmedi" akışı. Birden fazla gişe, koltuk ya da kasa desteklenir.
- **Randevular.** Seçilen gün için toplu randevu saati üretme, onaylama, tamamlama ve iptal.
- **Ürünler ve stok.** Fiyat, maliyet ve süre tanımlama; stok takibi açık ürünlerde stok sıraya girişte düşer, iptalde geri eklenir. Ürün satıştan kaldırılabilir.
- **Kuponlar.** Yüzde indirimli kod oluşturma ve kullanım sınırı.
- **Analitik.** 30 günlük ciro, maliyet, net kâr, ortalama hizmet süresi, gelmeyen oranı, saatlik yoğunluk ve CSV dışa aktarım.
- **QR afişi.** İşletmeye özel `/q/[slug]` adresine giden, yazdırılabilir QR kod.
- **Özellik anahtarları.** Ön sipariş, mesajlaşma, öncelik şeridi, konum doğrulaması ve TV/tablet modu ayrı ayrı açılıp kapatılır.

### TV ve giriş tableti (isteğe bağlı)

- Varsayılan olarak **kapalıdır**; işletme panelden açar.
- Cihaz, panelde üretilen **6 karakterli, 15 dakika geçerli** bir kodla `/kiosk/pair` sayfasından bağlanır ve istenince uzaktan kaldırılır.
- **TV ekranı** (`/kiosk/[slug]/tv`): çağrılan numaralar, sıradakiler, tahmini süreler, QR ile katılım kutusu, zil sesi ve Türkçe sesli anons, tam ekran düğmesi.
- **Giriş tableti** (`/kiosk/[slug]/checkin`): telefonu olmayan müşteri adını yazıp tabletten numara alır.

### Platform yönetimi (`/admin`)

- İşletme onay akışı: `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`; her işlem `AuditLog`'a yazılır.
- Kategori ekleme, kullanıcı ve destek bileti yönetimi, genel sistem özeti.

### Güvenlik

- Parolalar `scrypt` ile özetlenir; kısa ömürlü JWT erişim token'ı ve yenilenen (rotate edilen) refresh token kullanılır.
- Socket.IO bağlantısı kimlik doğrulamalıdır; `admin:panel`, `user:{id}`, `kiosk:{businessId}` ve `chat:{id}` odalarına katılım sunucuda yetki kontrolünden geçer.
- Stok düşümü ve kupon kullanımı Prisma `$transaction` içinde yapılır, böylece aynı anda gelen isteklerde fazla satış olmaz.
- API'de `helmet`, CORS kısıtlaması ve istek sınırlama (`@fastify/rate-limit`) açıktır.

---

## Arayüz ve animasyonlar

Animasyonlar süs olsun diye değil, bir şeyin değiştiğini göstermek için kullanılır. Hepsi işletim sistemindeki **"hareketi azalt"** ayarına uyar.

| Yer | Ne oluyor |
| :--- | :--- |
| Ana sayfa başlığı | Her kelime kendi satırının altından yukarı kayarak belirir (`RiseInWords`). |
| Kategori kısayolları | Seçilen kategorinin ikonu kendine özgü küçük bir hareket yapar: kruvasan kabarır, makas kırpar, steteskop sallanır, fincan kalkıp iner, anahtar civata çevirir, pati seker. Hareketler CSS keyframe'leriyle yapılır, sayfa meşgulken de akıcı kalır. |
| Logo ve yazı | Fare üzerine gelince bir ışık bandı soldan sağa önce logodan, sonra "Queue" ve "Less" üzerinden geçer. |
| Canlı bilet | Bilet numarası mekanik numaratör (split-flap) gibi döner; kalan süre sayıları kayarak değişir. |
| İşletme paneli menüsü | Seçili sekmenin arkasındaki vurgu bir sekmeden diğerine kayar; diğer sekmeler fare üzerine gelince hafifçe aydınlanır. |
| Tema geçişi | Açık ve koyu tema arasında tıklanan noktadan büyüyen bir daireyle geçilir. |

---

## Mimari

```mermaid
flowchart TB
    subgraph Clients["İstemciler"]
        WEB["apps/web: Next.js 15, Tailwind v4, Motion, PWA"]
        MOB["apps/mobile: React Native, Expo Router"]
    end

    subgraph Shared["Ortak paketler"]
        SH["packages/shared: Zod şemaları, tipler, ETA, Socket kontratları"]
        DT["packages/design-tokens: açık / koyu tema tokenları"]
        SDK["packages/api-client: HTTP + Socket.IO istemcisi"]
    end

    subgraph Backend["apps/api: Fastify 5 + Socket.IO"]
        API["Modüler REST servisleri + OpenAPI (/docs)"]
        WS["Kimlik doğrulamalı Socket.IO"]
    end

    subgraph Data["Veri"]
        PG[("PostgreSQL 16 / Prisma")]
        RD[("Redis 7, isteğe bağlı")]
    end

    WEB --> SDK
    MOB --> SDK
    WEB --> DT
    MOB --> DT
    SDK --> SH
    API --> SH
    WEB <--> API
    MOB <--> API
    WEB <--> WS
    MOB <--> WS
    API --> PG
    WS --> RD
```

### Klasör yapısı

```text
Queueless/
├── apps/
│   ├── api/            # Fastify REST API, Prisma şeması ve seed, Socket.IO
│   │   └── src/modules # admin, analytics, appointments, auth, businesses, chats,
│   │                   # discounts, history, kiosk, notifications, products, queues, tickets
│   ├── web/            # Next.js App Router: müşteri, işletme, admin, TV ve tablet ekranları
│   └── mobile/         # Expo Router: keşfet, QR tarama, biletler, işletme, profil
├── packages/
│   ├── shared/         # Zod şemaları, Socket.IO tipleri, ETA ve mesafe hesapları
│   ├── api-client/     # Web ve mobilin ortak kullandığı API ve socket istemcisi
│   ├── design-tokens/  # Tema tokenları ve logo
│   └── tsconfig/       # Ortak TypeScript ayarları
├── infra/              # Dockerfile'lar ve kurulum betikleri
├── docs/screenshots/   # README görselleri
├── docker-compose.yml       # Geliştirme: PostgreSQL 16 + Redis 7
├── docker-compose.prod.yml  # Üretim yığını
└── turbo.json               # Turborepo görevleri
```

### Web sayfaları

| Adres | Sayfa |
| :--- | :--- |
| `/` | Keşfet: arama, kategoriler, açık işletmeler, aktif bilet |
| `/b/[slug]` | İşletme sayfası ve sıraya girme |
| `/q/[slug]` | QR ile uygulamasız sıraya girme ve canlı bilet |
| `/a/[slug]` | Randevu alma |
| `/customer` | Biletlerim, randevularım, bildirimler |
| `/business` | İşletme paneli |
| `/admin` | Platform yönetimi |
| `/kiosk/pair` | TV veya tableti bağlama |
| `/kiosk/[slug]/tv` | Bekleme salonu TV ekranı |
| `/kiosk/[slug]/checkin` | Giriş tableti |
| `/login`, `/register` | Giriş ve kayıt |

---

## Teknolojiler

| Katman | Kullanılanlar |
| :--- | :--- |
| Web | Next.js 15 (App Router), React 19, Tailwind CSS 4, Motion, lucide-react, qrcode.react |
| Mobil | Expo 53, React Native 0.79, Expo Router, expo-camera, expo-location, expo-secure-store |
| API | Fastify 5, Socket.IO 4, Prisma 6, Zod, JWT, helmet, rate-limit, Swagger UI |
| Veri | PostgreSQL 16, Redis 7 (çoklu sunucuda Socket.IO için, isteğe bağlı) |
| Araçlar | pnpm workspaces, Turborepo, TypeScript 5.8, Vitest, Docker Compose |

---

## Kurulum

### Gereksinimler

- Node.js 20 veya üstü, pnpm 10 veya üstü
- Docker (PostgreSQL ve Redis için) ya da yerel PostgreSQL 16
- Redis isteğe bağlıdır; yoksa Socket.IO tek sunucu modunda çalışır

### 1. Depoyu indir ve bağımlılıkları kur

```bash
git clone https://github.com/Stronoff03/Queueless.git
cd Queueless
pnpm install

cp .env.example .env
cp .env.example apps/api/.env
```

### 2. Veritabanını başlat ve demo verisini yükle

```bash
docker compose up -d   # PostgreSQL 16 + Redis 7

pnpm db:generate       # Prisma istemcisini üret
pnpm db:push           # Şemayı veritabanına uygula
pnpm db:seed           # Demo işletmeleri, ürünleri ve hesapları yükle
```

### 3. Uygulamaları çalıştır

```bash
pnpm dev:api      # API: http://localhost:4000  (Swagger: http://localhost:4000/docs)
pnpm dev:web      # Web: http://localhost:3000
pnpm dev:mobile   # Mobil: Expo Metro
```

---

## Demo hesapları

Seed sonrası tüm demo hesaplarının parolası `123456`'dır. Bu hesaplar yalnızca yerel geliştirme içindir.

| Rol | E-posta | Not |
| :--- | :--- | :--- |
| Platform yöneticisi | `admin@queueless.app` | `/admin` |
| İşletme sahibi (Hafize Fırın) | `hafize@test.com` | Sıra açık, TV ekranı açık: `/kiosk/hafize-firin/tv` |
| İşletme sahibi (Mahmut Berber) | `mahmut@test.com` | Sıra ve randevu, TV ekranı kapalı |
| İşletme sahibi (Usta Oto & Teknik Servis) | `ahmet@test.com` | Sıra |
| Müşteri | `customer@test.com` | `/customer` |

---

## Ortam değişkenleri

Örnek değerler `.env.example` dosyasındadır. Gerçek anahtarları hiçbir zaman depoya eklemeyin; `.env` dosyaları `.gitignore` içindedir.

| Değişken | Açıklama |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL bağlantı adresi |
| `REDIS_URL` | Redis adresi (isteğe bağlı) |
| `PORT`, `HOST`, `NODE_ENV` | API sunucu ayarları |
| `CORS_ORIGIN` | API'ye istek atabilecek web adresleri |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Oturum token'larının imza anahtarları |
| `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_DAYS` | Token süreleri |
| `GUEST_TOKEN_SECRET` | Misafir biletlerinin imza anahtarı |
| `KIOSK_TOKEN_SECRET` | TV ve tablet cihaz token'larının imza anahtarı |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, `NEXT_PUBLIC_APP_URL` | Web uygulamasının API, socket ve kendi adresi |
| `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WS_URL` | Mobil uygulamanın API ve socket adresi |

---

## Test ve derleme

```bash
pnpm typecheck                       # Bütün paketlerde tip denetimi
pnpm test                            # ETA ve mesafe hesapları, kripto / JWT ve sağlık testleri
pnpm --filter @queueless/api build   # API üretim derlemesi
pnpm --filter @queueless/web build   # Web üretim derlemesi
```

---

## Dal düzeni

Her iş kendi dalında yapılır ve `main`'e birleştirilir. Dal adları işin türüyle başlar:

| Önek | Kullanım | Örnek |
| :--- | :--- | :--- |
| `feat/` | Yeni özellik ya da arayüz değişikliği | `feat/category-chip-gestures` |
| `fix/` | Hata düzeltmesi | `fix/kiosk-reconnect` |
| `docs/` | Dokümantasyon | `docs/readme-rewrite` |
| `chore/` | Bakım, yapılandırma | `chore/deps-update` |

---

## Ekip

- **Tuna Özsinan**
- **İbrahim Atasoy**
- **Bora Ersoy**
