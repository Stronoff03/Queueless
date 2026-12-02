import { PrismaClient, UserRole, ServiceMode, ApprovalStatus, DiscountType } from '@prisma/client';
import { hashPassword } from '../src/lib/crypto.js';

const prisma = new PrismaClient();

const CATEGORIES = [
  { slug: 'bakery', nameTr: 'Fırın & Pastane', nameEn: 'Bakery', icon: 'croissant', sortOrder: 1 },
  { slug: 'barber', nameTr: 'Berber & Kuaför', nameEn: 'Barber & Salon', icon: 'scissors', sortOrder: 2 },
  { slug: 'clinic', nameTr: 'Klinik & Sağlık', nameEn: 'Clinic & Health', icon: 'stethoscope', sortOrder: 3 },
  { slug: 'cafe', nameTr: 'Kafe & Kahve', nameEn: 'Cafe', icon: 'coffee', sortOrder: 4 },
  { slug: 'restaurant', nameTr: 'Restoran', nameEn: 'Restaurant', icon: 'utensils', sortOrder: 5 },
  { slug: 'repair', nameTr: 'Oto & Teknik Tamir', nameEn: 'Repair', icon: 'wrench', sortOrder: 6 },
  { slug: 'vet', nameTr: 'Veteriner', nameEn: 'Veterinary', icon: 'paw-print', sortOrder: 7 },
  { slug: 'dentist', nameTr: 'Diş Kliniği', nameEn: 'Dentist', icon: 'smile', sortOrder: 8 },
  { slug: 'pharmacy', nameTr: 'Eczane', nameEn: 'Pharmacy', icon: 'pill', sortOrder: 9 },
  { slug: 'other', nameTr: 'Diğer', nameEn: 'Other', icon: 'store', sortOrder: 99 },
];

async function main() {
  console.log('Seeding QueueLess v2 database...');

  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { nameTr: cat.nameTr, nameEn: cat.nameEn, icon: cat.icon, sortOrder: cat.sortOrder },
      create: cat,
    });
    categoryMap.set(cat.slug, record.id);
  }

  const demoPass = await hashPassword('123456');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@queueless.app' },
    update: {},
    create: {
      name: 'Platform Yöneticisi',
      email: 'admin@queueless.app',
      passwordHash: demoPass,
      role: UserRole.ADMIN,
      phone: '+905000000000',
    },
  });

  const owner1 = await prisma.user.upsert({
    where: { email: 'hafize@test.com' },
    update: {},
    create: {
      name: 'Hafize Hanım',
      email: 'hafize@test.com',
      passwordHash: demoPass,
      role: UserRole.BUSINESS_OWNER,
      phone: '+905001234001',
    },
  });

  const owner2 = await prisma.user.upsert({
    where: { email: 'mahmut@test.com' },
    update: {},
    create: {
      name: 'Mahmut Bey',
      email: 'mahmut@test.com',
      passwordHash: demoPass,
      role: UserRole.BUSINESS_OWNER,
      phone: '+905001234002',
    },
  });

  const owner3 = await prisma.user.upsert({
    where: { email: 'ahmet@test.com' },
    update: {},
    create: {
      name: 'Usta Ahmet',
      email: 'ahmet@test.com',
      passwordHash: demoPass,
      role: UserRole.BUSINESS_OWNER,
      phone: '+905001234003',
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'customer@test.com' },
    update: {},
    create: {
      name: 'Canberk T.',
      email: 'customer@test.com',
      passwordHash: demoPass,
      role: UserRole.CUSTOMER,
      phone: '+905321112233',
    },
  });

  // 1. Hafize Fırın — Queue + Preorder, Optional Kiosk ENABLED for demo
  const hafize = await prisma.business.upsert({
    where: { slug: 'hafize-firin' },
    update: {},
    create: {
      ownerId: owner1.id,
      categoryId: categoryMap.get('bakery')!,
      slug: 'hafize-firin',
      name: 'Hafize Fırın',
      description: 'Bostanlı\'nın günlük taze ekşi mayalı ekmek, kruvasan ve fıstıklı baklava fırını.',
      serviceMode: ServiceMode.QUEUE,
      address: 'Bostanlı Mah. Cemal Gürsel Cad. No:42, İzmir',
      phone: '+902323301010',
      latitude: 38.455814,
      longitude: 27.102836,
      approvalStatus: ApprovalStatus.APPROVED,
      ratingAverage: 4.8,
      ratingCount: 128,
      totalCustomersServed: 1250,
      settings: {
        create: {
          kioskEnabled: true,
          kioskCheckinEnabled: true,
          kioskVoiceEnabled: true,
          kioskShowQr: true,
          kioskShowEta: true,
          kioskTheme: 'dark',
          kioskCustomBanner: 'Sıranız geldiğinde ilgili kasaya yaklaşınız',
          preorderEnabled: true,
          chatEnabled: true,
          vipLaneEnabled: true,
          geofenceCheckinEnabled: true,
          geofenceRadiusMeters: 200,
          defaultServiceMinutes: 4,
        },
      },
      queue: {
        create: {
          isOpen: true,
          isPaused: false,
          dailySequence: 12,
          lastResetDate: new Date().toISOString().slice(0, 10),
        },
      },
      counters: {
        create: [
          { name: 'Kasa 1', staffName: 'Hafize H.', sortOrder: 1 },
          { name: 'Kasa 2', staffName: 'Selin A.', sortOrder: 2 },
        ],
      },
      products: {
        create: [
          { name: 'Çikolatalı Pasta', description: 'Ev yapımı bitter çikolatalı dilim', price: 110, cost: 42, durationMinutes: 3, trackStock: true, stockQuantity: 18, categoryTag: 'Pastalar' },
          { name: 'Antep Fıstıklı Baklava (500g)', description: 'Günlük çıtır tepsi', price: 240, cost: 115, durationMinutes: 4, trackStock: true, stockQuantity: 12, categoryTag: 'Tatlılar' },
          { name: 'Ekşi Mayalı Ekmek', description: '24 saat soğuk fermantasyon', price: 65, cost: 22, durationMinutes: 2, trackStock: true, stockQuantity: 35, categoryTag: 'Ekmek' },
          { name: 'Tereyağlı Kruvasan', description: 'Taze fırından', price: 75, cost: 28, durationMinutes: 2, trackStock: true, stockQuantity: 24, categoryTag: 'Hamur İşleri' },
        ],
      },
      discounts: {
        create: {
          code: 'HOSGELDIN15',
          type: DiscountType.PERCENTAGE,
          value: 15,
          minOrderAmount: 100,
          maxUsageCount: 100,
        },
      },
    },
  });

  // 2. Mahmut Berber — Appointment + Queue BOTH, Optional Kiosk DISABLED (default!)
  const mahmut = await prisma.business.upsert({
    where: { slug: 'mahmut-berber' },
    update: {},
    create: {
      ownerId: owner2.id,
      categoryId: categoryMap.get('barber')!,
      slug: 'mahmut-berber',
      name: 'Mahmut Berber',
      description: 'Kişiye özel saç kesimi, sakal şekillendirme ve cilt bakımı.',
      serviceMode: ServiceMode.BOTH,
      address: 'Seyhan Bulvarı No:18, Adana',
      phone: '+903224502020',
      latitude: 36.991427,
      longitude: 35.325542,
      approvalStatus: ApprovalStatus.APPROVED,
      ratingAverage: 4.9,
      ratingCount: 84,
      totalCustomersServed: 850,
      settings: {
        create: {
          kioskEnabled: false,
          kioskCheckinEnabled: false,
          preorderEnabled: false,
          chatEnabled: true,
          vipLaneEnabled: true,
          defaultServiceMinutes: 30,
        },
      },
      queue: {
        create: {
          isOpen: true,
          isPaused: false,
          dailySequence: 4,
          lastResetDate: new Date().toISOString().slice(0, 10),
        },
      },
      counters: {
        create: [{ name: 'Koltuk 1', staffName: 'Mahmut Usta', sortOrder: 1 }],
      },
      products: {
        create: [
          { name: 'Saç Kesimi', description: 'Yıkama ve şekillendirme dahil', price: 350, cost: 40, durationMinutes: 40, trackStock: false },
          { name: 'Sakal Tıraşı', description: 'Sıcak havlu ile geleneksel tıraş', price: 200, cost: 25, durationMinutes: 25, trackStock: false },
          { name: 'Saç + Sakal Paket', description: 'Komple bakım', price: 500, cost: 60, durationMinutes: 60, trackStock: false },
        ],
      },
    },
  });

  // 3. Usta Tamirci — Queue only, Kiosk DISABLED
  await prisma.business.upsert({
    where: { slug: 'usta-tamirci' },
    update: {},
    create: {
      ownerId: owner3.id,
      categoryId: categoryMap.get('repair')!,
      slug: 'usta-tamirci',
      name: 'Usta Oto & Teknik Servis',
      description: 'Hızlı periyodik bakım, arıza tespit ve lastik değişimi.',
      serviceMode: ServiceMode.QUEUE,
      address: 'Atatürk Oto Sanayi 2. Kısım, Maslak, İstanbul',
      phone: '+902122854040',
      latitude: 41.112281,
      longitude: 29.020317,
      approvalStatus: ApprovalStatus.APPROVED,
      ratingAverage: 4.7,
      ratingCount: 56,
      totalCustomersServed: 420,
      settings: {
        create: {
          kioskEnabled: false,
          defaultServiceMinutes: 20,
        },
      },
      queue: {
        create: {
          isOpen: true,
          isPaused: false,
          dailySequence: 2,
          lastResetDate: new Date().toISOString().slice(0, 10),
        },
      },
      counters: {
        create: [{ name: 'Lift 1', staffName: 'Ahmet Usta', sortOrder: 1 }],
      },
      products: {
        create: [
          { name: 'OBD Arıza Tespiti', description: 'Bilgisayarlı kontrol', price: 450, cost: 50, durationMinutes: 20, trackStock: false },
          { name: 'Yağ & Filtre Bakımı', description: 'Tam sentetik değişim', price: 1850, cost: 920, durationMinutes: 45, trackStock: false },
        ],
      },
    },
  });

  // Generate sample appointment slots for Mahmut Berber for tomorrow
  const existingSlots = await prisma.timeSlot.count({ where: { businessId: mahmut.id } });
  if (existingSlots === 0) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setMinutes(0, 0, 0);
    const slots = [];
    for (let h = 10; h < 18; h++) {
      const start = new Date(tomorrow);
      start.setHours(h, 0, 0, 0);
      const end = new Date(start.getTime() + 45 * 60_000);
      slots.push({ businessId: mahmut.id, startTime: start, endTime: end });
    }
    await prisma.timeSlot.createMany({ data: slots });
  }

  console.log('✅ Seed complete:', {
    admin: admin.email,
    owners: [owner1.email, owner2.email, owner3.email],
    customer: customer.email,
    businesses: [hafize.slug, mahmut.slug, 'usta-tamirci'],
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
