<div align="center">
  <img src="packages/design-tokens/assets/logo.png" alt="QueueLess Logo" width="112" />
  <h1>QueueLess v2</h1>
  <p><strong>Akıllı Canlı Sıra, Randevu, Uygulamasız QR Katılım ve İsteğe Bağlı TV/Kiosk Platformu</strong></p>

  <p>
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/Expo-React%20Native-000020?style=flat-square&logo=expo&logoColor=white" alt="Expo" />
    <img src="https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white" alt="Fastify 5" />
    <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
    <img src="https://img.shields.io/badge/Socket.IO-4-010101?style=flat-square&logo=socketdotio&logoColor=white" alt="Socket.IO 4" />
    <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 6" />
  </p>
</div>

---

**QueueLess v2**, fırın, berber, klinik, kafe, veteriner ve teknik servis gibi fiziksel işletmelerin kuyruk ve randevu süreçlerini dijitalleştiren; müşterilerin uygulama indirmeden **QR kodla saniyeler içinde sıraya katılabildiği**, canlı tahmini bekleme süresini takip edebildiği ve işletmelerin tüm operasyonunu tek merkezden yönetebildiği baştan sona yenilenmiş bir **TypeScript Monorepo** platformudur.

---

## Ekran Görüntüleri

### Web Ana Sayfa & Canlı Mekanik Sıra Panosu
İsviçre yönlendirme (wayfinding) disiplini, 3D mekanik split-flap bilet göstergesi, kayan kategori sekmeleri (`layoutId`) ve dokunsal (tactile) butonlarla kurgulanmış ana keşif arayüzü.

![QueueLess v2 Web Ana Sayfa](docs/screenshots/web-home.png)

### İsteğe Bağlı 16:9 TV / Kiosk Bekleme Ekranı (`/kiosk/[slug]/tv`)
İşletme sahibinin ayarlardan isteğe bağlı olarak açabildiği (`kioskEnabled`), 6 metreden rahatça okunabilen yüksek kontrastlı mat antrasit bekleme salonu panosu, mekanik bilet çağrı animasyonu, Türkçe sesli anons (TTS + zil) ve köşede temassız QR katılım bloğu.

![QueueLess v2 TV Kiosk Bekleme Ekranı](docs/screenshots/web-kiosk-tv.png)

### Android / Mobil — Uygulamasız QR Sıra Katılımı & Fiziksel Delikli Canlı Bilet
Müşteriler işletmedeki QR kodu okutarak doğrudan tarayıcıdan ürün/hizmet seçip sıraya katılır ve fiziksel biniş kartı estetiğindeki canlı biletlerini (`A-013`) gerçek zamanlı olarak takip eder.

| QR Hızlı Katılım Formu (`/q/[slug]`) | Fiziksel Delikli Canlı Sıra Bileti |
| :---: | :---: |
| <img src="docs/screenshots/android-qr-form.png" alt="Android QR Katılım Formu" width="320" /> | <img src="docs/screenshots/android-live-ticket.png" alt="Android Canlı Sıra Bileti" width="320" /> |

### Figma Tasarım Sistemi (Light & Dark Mod)
Stitch ve Figma üzerinde kurulan, `Primitives` + `Color (Light/Dark)` + `Spacing` + `Radius` değişkenlerine bağlı tek kaynaklı tasarım sistemi: [QueueLess v2 — Figma Design System & UI](https://www.figma.com/design/bT4fdffZ8jiMKfI5LP79jd)

![QueueLess v2 Figma Tasarım Sistemi](docs/screenshots/figma-design-system.png)

---

## Temel Özellikler

### Müşteri & Misafir Deneyimi
- **Uygulamasız QR Sıra & Randevu (`/q/[slug]`, `/a/[slug]`):** Hesap açmadan saniyeler içinde sıraya katılma veya randevu alma; imzalı `guestToken` ile yalnızca kendi biletini canlı takip etme, varış onaylama ve iptal etme.
- **Akıllı Dinamik Bekleme Süresi (EMA ETA):** Son 7 gündeki gerçek servis sürelerinin Üstel Hareketli Ortalaması (EMA), sepetteki ürünlerin hazırlama süreleri ve aktif gişe/koltuk sayısına göre dinamik tahmini bekleme süresi.
- **Konum Doğrulamalı "Geldim" Check-in:** Haversine mesafe hesabıyla işletmeye belirli yarıçap (`geofenceRadiusMeters`) içine girildiğinde varış onayı.
- **Ön Sipariş, Sepet & Kuponlar:** Sıraya girerken ürün/hizmet seçimi, kupon doğrulama (`HOSGELDIN15`) ve kasada ödeme / ön ödeme tercihi.
- **Canlı Sohbet, Bildirim Merkezi & Doğrulanmış Değerlendirmeler:** İşletmeyle gerçek zamanlı mesajlaşma, bildirim takibi ve tamamlanan ziyaretlere yıldızlı yorum bırakma.

### İşletme Sahibi Komuta Merkezi (`/business`)
- **Canlı Sıra Yönetimi:** Tek tıkla **"Sıradakini çağır"**, çoklu gişe/koltuk/kasa (`Kasa 1`, `Kasa 2`, `Koltuk 1`), **VIP / Acil önceliklendirme**, kuyruğu duraklatma/açma-kapama, `Tamamla` ve `Gelmedi (No-Show)` akışı.
- **İsteğe Bağlı TV / Kiosk Modu (`kioskEnabled`):** Varsayılan olarak kapalıdır; TV ekranı veya giriş tableti olan işletmeler ayarlardan tek tıkla açabilir, **6 karakterli tek kullanımlık eşleştirme kodu** (`/kiosk/pair`) ile cihaz bağlayabilir ve istediğinde uzaktan iptal edebilir.
- **Ürün/Hizmet, Stok & Kârlılık Yönetimi:** Açık `trackStock` bayrağıyla atomik stok düşümü ve iptalde otomatik stok iadesi; satış dışı (`isOffSale`) bırakma, birim maliyet ve net kâr takibi.
- **Randevu Slot Üretici & Kuponlar:** Seçilen tarih ve saat aralığı için toplu randevu slotu üretme, kupon oluşturma ve kullanım limiti kontrolü.
- **Analitik & CSV Dışa Aktarım:** Ciro, maliyet, net kâr, ortalama servis süresi, no-show oranı, 24 saatlik yoğunluk grafiği ve tek tıkla CSV rapor indirme.
- **Yazdırılabilir QR Afişi:** İşletmeye özel `/q/[slug]` QR kod afişi.

### Platform Yönetimi (`/admin`) & Güvenlik
- **İşletme Onay & Moderasyon Kuyruğu:** `PENDING` → `APPROVED` / `REJECTED` / `SUSPENDED` iş akışı ve `AuditLog` denetim kayıtları.
- **Dinamik Kategori & Destek Biletleri:** Admin panelinden yeni kategori ekleme, kullanıcı listesi ve destek bileti yönetimi.
- **Güvenlik Sertleştirmesi:**
  - `scrypt` parola özetleme + rotasyonlu `RefreshToken` + kısa ömürlü JWT `AccessToken`.
  - **Authenticated Socket.IO Handshake & Oda Yetkilendirmesi:** `admin:panel`, `user:{id}`, `kiosk:{businessId}` ve `chat:{id}` odalarında sunucu tarafı zorunlu kimlik/yetki kontrolü.
  - Prisma `$transaction` içinde yarış koşulsuz (race-condition-free) stok düşümü ve kupon kullanımı.

---

## Sistem Mimarisi

```mermaid
flowchart TB
    subgraph Clients["İstemciler"]
        WEB["apps/web — Next.js 15 + Tailwind v4 + Motion + PWA"]
        MOB["apps/mobile — React Native + Expo Router"]
    end

    subgraph Shared["Ortak Workspace Paketleri"]
        SH["packages/shared (Zod, Tipler, EMA ETA, Socket Kontratları)"]
        DT["packages/design-tokens (Light/Dark Tokenlar)"]
        SDK["packages/api-client (HTTP + Socket.IO SDK)"]
    end

    subgraph Backend["apps/api — Fastify 5 + Authenticated Socket.IO"]
        API["13 Modüler Domain Servisi + OpenAPI (/docs)"]
        WS["Authenticated Socket.IO (Opsiyonel Redis Adapter)"]
    end

    subgraph Data["Veri Katmanı"]
        PG[("PostgreSQL 16 (Prisma ORM)")]
        RD[("Redis 7 (Opsiyonel Pub/Sub)")]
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

### Monorepo Klasör Yapısı

```text
Queueless/
├── apps/
│   ├── api/                # Fastify 5 REST API, Prisma şeması, Authenticated Socket.IO
│   ├── web/                # Next.js 15 App Router, QR Misafir, İşletme, Admin & Opsiyonel Kiosk/TV
│   └── mobile/             # React Native + Expo Router (QR Kamera, GPS, SecureStore)
├── packages/
│   ├── shared/             # Ortak Zod şemaları, Socket.IO tipleri, EMA ETA & Haversine motoru
│   ├── api-client/         # Web & Mobil ortak HTTP + Socket istemci SDK'sı
│   ├── design-tokens/      # Light/Dark CSS ve JS tasarım tokenları + marka logosu
│   └── tsconfig/           # Paylaşılan TypeScript yapılandırmaları
├── infra/
│   ├── docker/             # Multi-stage api.Dockerfile & web.Dockerfile
│   └── scripts/            # Windows kurulum yardımcı betikleri
├── docs/screenshots/       # Canlı Web, Kiosk, Android ve Figma ekran görüntüleri
├── docker-compose.yml      # Geliştirme ortamı (PostgreSQL 16 + Redis 7)
├── docker-compose.prod.yml # Production deployment stack
└── turbo.json              # Turborepo görev boru hattı
```

---

## Hızlı Kurulum ve Çalıştırma

### Gereksinimler
- **Node.js** `>= 20` ve **pnpm** `>= 10`
- **PostgreSQL 16** (Docker Compose veya yerel kurulum)
- *(Opsiyonel)* **Redis 7** (çoklu sunucu Socket.IO ölçekleme için; yoksa otomatik tek düğüm bellek modunda çalışır)

### 1. Kurulum & Ortam Değişkenleri

```bash
git clone https://github.com/Stronoff03/Queueless.git
cd Queueless
pnpm install

cp .env.example .env
cp .env.example apps/api/.env
```

### 2. Veritabanını Başlatma ve Seed

```bash
# Docker ile PostgreSQL 16 + Redis 7 başlatmak için:
docker compose up -d

# Prisma Client üret, şemayı uygula ve demo verilerini yükle:
pnpm db:generate
pnpm db:push
pnpm db:seed
```

### 3. Uygulamaları Çalıştırma

```bash
# Backend API (http://localhost:4000 | Swagger: http://localhost:4000/docs)
pnpm dev:api

# Web Uygulaması + PWA + Kiosk (http://localhost:3000)
pnpm dev:web

# Mobil Uygulama (Expo Metro — iOS / Android)
pnpm dev:mobile
```

---

## Demo Hesapları (Seed Sonrası)

Tüm demo hesaplarının varsayılan parolası **`123456`** olarak tanımlıdır:

| Rol | E-posta | Not |
| :--- | :--- | :--- |
| **Platform Yöneticisi (Admin)** | `admin@queueless.app` | `/admin` onay ve kategori yönetimi |
| **İşletme Sahibi (Hafize Fırın)** | `hafize@test.com` | Canlı sıra + **TV Kiosk Etkin** (`/kiosk/hafize-firin/tv`) |
| **İşletme Sahibi (Mahmut Berber)** | `mahmut@test.com` | Sıra + Randevu + **TV Kiosk Kapalı** |
| **İşletme Sahibi (Usta Tamirci)** | `ahmet@test.com` | Canlı sıra |
| **Müşteri** | `customer@test.com` | `/customer` aktif bilet ve geçmiş |

---

## Test ve Doğrulama Komutları

```bash
pnpm typecheck                       # Tüm 7 TypeScript paketinde tip denetimi
pnpm test                            # Shared (ETA/Haversine) + API (Crypto/JWT/Security) testleri
pnpm --filter @queueless/api build   # Fastify API üretim derlemesi
pnpm --filter @queueless/web build   # Next.js 15 üretim derlemesi
```

---

## Ekip

- **Tuna Özsinan**
- **İbrahim Atasoy**
- **Bora Ersoy**
