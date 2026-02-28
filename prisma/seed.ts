import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Helper: generate a date within the last N days from now
// ---------------------------------------------------------------------------
function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------
async function main() {
  console.log('🌱 Seeding database …');

  // ========================================================================
  // 1. Clear existing data in reverse dependency order
  // ========================================================================
  console.log('  Clearing existing data …');
  await prisma.auditLog.deleteMany();
  await prisma.debtPayment.deleteMany();
  await prisma.debt.deleteMany();
  await prisma.siteFund.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.userSiteAssignment.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.user.deleteMany();
  await prisma.constructionSite.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.appSetting.deleteMany();

  // ========================================================================
  // 2. Demo Admin
  // ========================================================================
  console.log('  Creating demo admin …');
  const passwordHash = await bcrypt.hash('demo123', 10);
  const admin = await prisma.admin.create({
    data: {
      email: 'demo@admin.com',
      passwordHash,
      name: 'Demo Admin',
      role: 'SUPER_ADMIN',
    },
  });

  // ========================================================================
  // 3. Expense Categories (10)
  // ========================================================================
  console.log('  Creating expense categories …');
  const categoriesData = [
    { nameTr: 'İnşaat Malzemesi', nameRu: 'Строительные материалы', nameEn: 'Building Materials', icon: '🧱', sortOrder: 1 },
    { nameTr: 'Alet & Ekipman', nameRu: 'Инструменты и оборудование', nameEn: 'Tools & Equipment', icon: '🔧', sortOrder: 2 },
    { nameTr: 'Nakliye', nameRu: 'Транспортировка', nameEn: 'Transportation', icon: '🚛', sortOrder: 3 },
    { nameTr: 'İşçilik Ödemesi', nameRu: 'Оплата работ', nameEn: 'Labor Payment', icon: '👷', sortOrder: 4 },
    { nameTr: 'Yemek & İaşe', nameRu: 'Питание', nameEn: 'Food & Catering', icon: '🍽️', sortOrder: 5 },
    { nameTr: 'Yakıt', nameRu: 'Топливо', nameEn: 'Fuel', icon: '⛽', sortOrder: 6 },
    { nameTr: 'Ofis Giderleri', nameRu: 'Офисные расходы', nameEn: 'Office Expenses', icon: '🏢', sortOrder: 7 },
    { nameTr: 'Kira', nameRu: 'Аренда', nameEn: 'Rent', icon: '🏠', sortOrder: 8 },
    { nameTr: 'Vergi & Harç', nameRu: 'Налоги и сборы', nameEn: 'Taxes & Fees', icon: '📋', sortOrder: 9 },
    { nameTr: 'Diğer', nameRu: 'Прочее', nameEn: 'Other', icon: '📦', sortOrder: 10 },
  ];

  const categories: { id: number }[] = [];
  for (const c of categoriesData) {
    const cat = await prisma.expenseCategory.create({ data: c });
    categories.push(cat);
  }

  // ========================================================================
  // 4. Construction Sites (5)
  // ========================================================================
  console.log('  Creating construction sites …');
  const sitesData = [
    {
      nameRu: 'ЖК "Новый Горизонт"',
      nameTr: 'Yeni Ufuk Konutları',
      address: 'ул. Строителей, 15',
      clientName: 'ООО "ГоризонтСтрой"',
      budget: 15000000,
      status: 'ACTIVE' as const,
      startDate: daysAgo(120),
    },
    {
      nameRu: 'Офисный центр "Прогресс"',
      nameTr: 'Progress İş Merkezi',
      address: 'пр. Ленина, 42',
      clientName: 'АО "Прогресс"',
      budget: 8000000,
      status: 'ACTIVE' as const,
      startDate: daysAgo(90),
    },
    {
      nameRu: 'ТЦ "Мегаполис"',
      nameTr: 'Megapolis AVM',
      address: 'ул. Торговая, 1',
      clientName: 'ООО "Мегаполис Групп"',
      budget: 25000000,
      status: 'ACTIVE' as const,
      startDate: daysAgo(150),
    },
    {
      nameRu: 'Школа №15 реконструкция',
      nameTr: '15 No\'lu Okul Renovasyonu',
      address: 'ул. Школьная, 8',
      clientName: 'Администрация города',
      budget: 5000000,
      status: 'PAUSED' as const,
      startDate: daysAgo(200),
    },
    {
      nameRu: 'Частный дом Петровых',
      nameTr: 'Petrov Özel Evi',
      address: 'пос. Солнечный, д. 24',
      clientName: 'Петров А.В.',
      budget: 3000000,
      status: 'COMPLETED' as const,
      startDate: daysAgo(300),
      endDate: daysAgo(30),
    },
  ];

  const sites: { id: number }[] = [];
  for (const s of sitesData) {
    const site = await prisma.constructionSite.create({ data: s });
    sites.push(site);
  }

  // ========================================================================
  // 5. Users (8)
  // ========================================================================
  console.log('  Creating users …');
  const usersData = [
    { fullNameRu: 'Иванов Сергей', fullNameTr: 'Sergey İvanov', role: 'FOREMAN' as const, phone: '+7-900-111-2233' },
    { fullNameRu: 'Козлов Дмитрий', fullNameTr: 'Dmitriy Kozlov', role: 'WORKER' as const, phone: '+7-900-222-3344' },
    { fullNameRu: 'Мамедов Али', fullNameTr: 'Ali Mamedov', role: 'WORKER' as const, phone: '+7-900-333-4455' },
    { fullNameRu: 'Петрова Анна', fullNameTr: 'Anna Petrova', role: 'MANAGER' as const, phone: '+7-900-444-5566' },
    { fullNameRu: 'Юсупов Рустам', fullNameTr: 'Rustam Yusupov', role: 'WORKER' as const, phone: '+7-900-555-6677' },
    { fullNameRu: 'Кузнецов Павел', fullNameTr: 'Pavel Kuznetsov', role: 'FOREMAN' as const, phone: '+7-900-666-7788' },
    { fullNameRu: 'Ахмедов Тимур', fullNameTr: 'Timur Ahmedov', role: 'WORKER' as const, phone: '+7-900-777-8899' },
    { fullNameRu: 'Волков Андрей', fullNameTr: 'Andrey Volkov', role: 'WORKER' as const, phone: '+7-900-888-9900' },
  ];

  const users: { id: number }[] = [];
  for (const u of usersData) {
    const user = await prisma.user.create({ data: u });
    users.push(user);
  }

  // ========================================================================
  // 6. User ↔ Site Assignments
  // ========================================================================
  console.log('  Assigning users to sites …');
  // user index → site indexes
  const assignments: [number, number[]][] = [
    [0, [0, 1]],     // Иванов → sites 1, 2
    [1, [0]],         // Козлов → site 1
    [2, [1, 2]],      // Мамедов → sites 2, 3
    [3, [0, 1, 2]],   // Петрова → sites 1, 2, 3
    [4, [2]],          // Юсупов → site 3
    [5, [3, 4]],       // Кузнецов → sites 4, 5
    [6, [0, 2]],       // Ахмедов → sites 1, 3
    [7, [1, 4]],       // Волков → sites 2, 5
  ];

  const assignmentRows = assignments.flatMap(([userIdx, siteIdxs]) =>
    siteIdxs.map((siteIdx) => ({
      userId: users[userIdx].id,
      siteId: sites[siteIdx].id,
    })),
  );

  await prisma.userSiteAssignment.createMany({ data: assignmentRows });

  // ========================================================================
  // 7. Expenses (50+)
  // ========================================================================
  console.log('  Creating demo expenses …');

  const storeNames = ['Леруа Мерлен', 'Петрович', 'СтройМастер', 'OBI', 'Касторама'];

  // Helper to pick random item
  const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  interface ExpenseRow {
    userId: number;
    siteId: number;
    categoryId: number;
    descriptionRu: string;
    descriptionTr: string;
    storeName: string | null;
    amount: number;
    vatAmount: number | null;
    total: number;
    paymentMethod: 'CASH' | 'CARD' | 'TRANSFER';
    receiptStatus: 'READ' | 'PARTIAL' | 'MANUAL' | 'NO_RECEIPT';
    entryType: 'RECEIPT' | 'MANUAL' | 'DEBT' | 'PAYMENT';
    approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
    approvedBy: number | null;
    approvedAt: Date | null;
    isDemo: boolean;
    createdAt: Date;
  }

  // Detailed expense definitions to ensure good variety
  const expenseDefs: {
    userIdx: number;
    siteIdx: number;
    catIdx: number;
    descRu: string;
    descTr: string;
    store: string | null;
    amount: number;
    entry: 'RECEIPT' | 'MANUAL' | 'DEBT' | 'PAYMENT';
    receipt: 'READ' | 'PARTIAL' | 'MANUAL' | 'NO_RECEIPT';
    approval: 'APPROVED' | 'PENDING' | 'REJECTED';
    daysBack: number;
  }[] = [
    // --- Site 1: ЖК "Новый Горизонт" ---
    { userIdx: 0, siteIdx: 0, catIdx: 0, descRu: 'Цемент М500 50 мешков', descTr: 'M500 Çimento 50 torba', store: 'Леруа Мерлен', amount: 45000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 2 },
    { userIdx: 0, siteIdx: 0, catIdx: 0, descRu: 'Кирпич облицовочный 2000 шт', descTr: 'Tuğla 2000 adet', store: 'Петрович', amount: 78000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 5 },
    { userIdx: 1, siteIdx: 0, catIdx: 1, descRu: 'Перфоратор Bosch GBH 2-26', descTr: 'Bosch GBH 2-26 Kırıcı Delici', store: 'OBI', amount: 12500, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 8 },
    { userIdx: 1, siteIdx: 0, catIdx: 2, descRu: 'Доставка арматуры с базы', descTr: 'Demir donatı teslimatı', store: null, amount: 8500, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 10 },
    { userIdx: 6, siteIdx: 0, catIdx: 3, descRu: 'Оплата электрику за неделю', descTr: 'Elektrikçi haftalık ödeme', store: null, amount: 35000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 3 },
    { userIdx: 0, siteIdx: 0, catIdx: 4, descRu: 'Обеды для бригады 15 чел', descTr: 'Ekip öğle yemeği 15 kişi', store: null, amount: 7500, entry: 'MANUAL', receipt: 'MANUAL', approval: 'APPROVED', daysBack: 1 },
    { userIdx: 6, siteIdx: 0, catIdx: 5, descRu: 'Дизельное топливо для генератора', descTr: 'Jeneratör için dizel yakıt', store: null, amount: 15000, entry: 'RECEIPT', receipt: 'PARTIAL', approval: 'PENDING', daysBack: 4 },
    { userIdx: 1, siteIdx: 0, catIdx: 0, descRu: 'Фанера ФСФ 18мм 40 листов', descTr: '18mm Kontraplak 40 levha', store: 'СтройМастер', amount: 56000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 15 },
    { userIdx: 0, siteIdx: 0, catIdx: 1, descRu: 'Леса строительные аренда', descTr: 'İskele kiralama', store: null, amount: 120000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 20 },
    { userIdx: 6, siteIdx: 0, catIdx: 0, descRu: 'Плитка керамическая 120 м²', descTr: 'Seramik karo 120 m²', store: 'Леруа Мерлен', amount: 96000, entry: 'RECEIPT', receipt: 'READ', approval: 'PENDING', daysBack: 7 },

    // --- Site 2: Офисный центр "Прогресс" ---
    { userIdx: 0, siteIdx: 1, catIdx: 0, descRu: 'Гипсокартон KNAUF 200 листов', descTr: 'KNAUF Alçıpan 200 levha', store: 'Петрович', amount: 64000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 6 },
    { userIdx: 2, siteIdx: 1, catIdx: 0, descRu: 'Профиль для гипсокартона', descTr: 'Alçıpan profili', store: 'Петрович', amount: 28000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 6 },
    { userIdx: 3, siteIdx: 1, catIdx: 6, descRu: 'Канцтовары для прораба', descTr: 'Şef için kırtasiye', store: null, amount: 3500, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 12 },
    { userIdx: 7, siteIdx: 1, catIdx: 2, descRu: 'Грузоперевозка мебели', descTr: 'Mobilya nakliyesi', store: null, amount: 18000, entry: 'MANUAL', receipt: 'MANUAL', approval: 'APPROVED', daysBack: 14 },
    { userIdx: 2, siteIdx: 1, catIdx: 3, descRu: 'Оплата маляров за 3 дня', descTr: 'Boyacılara 3 günlük ödeme', store: null, amount: 27000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 9 },
    { userIdx: 0, siteIdx: 1, catIdx: 5, descRu: 'Бензин для служебного авто', descTr: 'Hizmet aracı için benzin', store: null, amount: 5200, entry: 'RECEIPT', receipt: 'PARTIAL', approval: 'APPROVED', daysBack: 3 },
    { userIdx: 7, siteIdx: 1, catIdx: 0, descRu: 'Краска водоэмульсионная 100л', descTr: 'Su bazlı boya 100L', store: 'Касторама', amount: 42000, entry: 'RECEIPT', receipt: 'READ', approval: 'PENDING', daysBack: 2 },
    { userIdx: 3, siteIdx: 1, catIdx: 8, descRu: 'Госпошлина за разрешение', descTr: 'İzin harcı', store: null, amount: 15000, entry: 'MANUAL', receipt: 'MANUAL', approval: 'APPROVED', daysBack: 25 },

    // --- Site 3: ТЦ "Мегаполис" ---
    { userIdx: 2, siteIdx: 2, catIdx: 0, descRu: 'Стальные балки 12м — 30 шт', descTr: 'Çelik kiriş 12m — 30 adet', store: 'СтройМастер', amount: 150000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 18 },
    { userIdx: 4, siteIdx: 2, catIdx: 0, descRu: 'Бетон М300 — 20 кубов', descTr: 'M300 Beton — 20 m³', store: null, amount: 140000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 22 },
    { userIdx: 6, siteIdx: 2, catIdx: 1, descRu: 'Сварочный аппарат ESAB', descTr: 'ESAB Kaynak makinesi', store: 'OBI', amount: 85000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 30 },
    { userIdx: 4, siteIdx: 2, catIdx: 2, descRu: 'Аренда автокрана на день', descTr: 'Vinç günlük kiralama', store: null, amount: 45000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 16 },
    { userIdx: 3, siteIdx: 2, catIdx: 3, descRu: 'Зарплата бетонщиков за 2 недели', descTr: 'Betoncuların 2 haftalık maaşı', store: null, amount: 120000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 14 },
    { userIdx: 2, siteIdx: 2, catIdx: 4, descRu: 'Питание на объекте за неделю', descTr: 'Şantiyede haftalık yemek', store: null, amount: 22000, entry: 'MANUAL', receipt: 'MANUAL', approval: 'APPROVED', daysBack: 7 },
    { userIdx: 4, siteIdx: 2, catIdx: 5, descRu: 'ГСМ для экскаватора', descTr: 'Ekskavatör için yakıt', store: null, amount: 32000, entry: 'RECEIPT', receipt: 'PARTIAL', approval: 'PENDING', daysBack: 5 },
    { userIdx: 6, siteIdx: 2, catIdx: 7, descRu: 'Аренда бытовок на месяц', descTr: 'Şantiye konteyner aylık kira', store: null, amount: 60000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 30 },
    { userIdx: 3, siteIdx: 2, catIdx: 8, descRu: 'Оплата инспекции стройнадзора', descTr: 'İnşaat denetim ücreti', store: null, amount: 25000, entry: 'MANUAL', receipt: 'MANUAL', approval: 'APPROVED', daysBack: 40 },
    { userIdx: 2, siteIdx: 2, catIdx: 0, descRu: 'Утеплитель минвата 500 м²', descTr: 'Mineral yün yalıtım 500 m²', store: 'Леруа Мерлен', amount: 87500, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 35 },
    { userIdx: 4, siteIdx: 2, catIdx: 1, descRu: 'Алмазные диски для болгарки', descTr: 'Avuç taşlama elmas diskleri', store: 'OBI', amount: 8400, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 11 },

    // --- Site 4: Школа №15 ---
    { userIdx: 5, siteIdx: 3, catIdx: 0, descRu: 'Штукатурка Ротбанд 200 мешков', descTr: 'Rotband sıva 200 torba', store: 'Касторама', amount: 52000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 45 },
    { userIdx: 5, siteIdx: 3, catIdx: 0, descRu: 'Трубы ПВХ для водоснабжения', descTr: 'Su tesisatı PVC borular', store: 'Петрович', amount: 34000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 50 },
    { userIdx: 5, siteIdx: 3, catIdx: 1, descRu: 'Инструменты для сантехника', descTr: 'Tesisatçı aletleri', store: 'OBI', amount: 9800, entry: 'RECEIPT', receipt: 'PARTIAL', approval: 'APPROVED', daysBack: 48 },
    { userIdx: 5, siteIdx: 3, catIdx: 3, descRu: 'Оплата сантехникам', descTr: 'Tesisatçılara ödeme', store: null, amount: 45000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 42 },
    { userIdx: 5, siteIdx: 3, catIdx: 6, descRu: 'Проектная документация', descTr: 'Proje belgeleri', store: null, amount: 18000, entry: 'MANUAL', receipt: 'MANUAL', approval: 'REJECTED', daysBack: 55 },
    { userIdx: 5, siteIdx: 3, catIdx: 2, descRu: 'Вывоз мусора с объекта', descTr: 'Şantiyeden moloz kaldırma', store: null, amount: 12000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 38 },

    // --- Site 5: Частный дом Петровых ---
    { userIdx: 5, siteIdx: 4, catIdx: 0, descRu: 'Черепица кровельная 150 м²', descTr: 'Çatı kiremidi 150 m²', store: 'СтройМастер', amount: 112000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 60 },
    { userIdx: 7, siteIdx: 4, catIdx: 0, descRu: 'Окна ПВХ 12 шт', descTr: 'PVC Pencere 12 adet', store: null, amount: 96000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 55 },
    { userIdx: 5, siteIdx: 4, catIdx: 3, descRu: 'Оплата кровельщикам', descTr: 'Çatı ustalarına ödeme', store: null, amount: 70000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 58 },
    { userIdx: 7, siteIdx: 4, catIdx: 2, descRu: 'Доставка окон', descTr: 'Pencere teslimatı', store: null, amount: 6000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 54 },
    { userIdx: 5, siteIdx: 4, catIdx: 9, descRu: 'Непредвиденные расходы', descTr: 'Beklenmeyen giderler', store: null, amount: 15000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'PENDING', daysBack: 50 },

    // --- Additional mixed expenses to reach 50+ ---
    { userIdx: 0, siteIdx: 0, catIdx: 0, descRu: 'Арматура A500 — 2 тонны', descTr: 'A500 Demir donatı — 2 ton', store: 'Петрович', amount: 98000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 28 },
    { userIdx: 1, siteIdx: 0, catIdx: 5, descRu: 'Заправка грузовика', descTr: 'Kamyon yakıt ikmali', store: null, amount: 8000, entry: 'RECEIPT', receipt: 'PARTIAL', approval: 'APPROVED', daysBack: 32 },
    { userIdx: 3, siteIdx: 1, catIdx: 7, descRu: 'Аренда склада на месяц', descTr: 'Depo aylık kirası', store: null, amount: 35000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 30 },
    { userIdx: 7, siteIdx: 1, catIdx: 4, descRu: 'Вода и напитки для бригады', descTr: 'Ekip için su ve içecekler', store: null, amount: 4200, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 19 },
    { userIdx: 4, siteIdx: 2, catIdx: 0, descRu: 'Сэндвич-панели 80 шт', descTr: 'Sandviç panel 80 adet', store: 'СтройМастер', amount: 145000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 25 },
    { userIdx: 6, siteIdx: 2, catIdx: 9, descRu: 'Мелкие расходы на объекте', descTr: 'Şantiyede ufak harcamalar', store: null, amount: 3200, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'REJECTED', daysBack: 13 },
    { userIdx: 0, siteIdx: 0, catIdx: 3, descRu: 'Премия бригадиру за срок', descTr: 'Ustabaşına süre primi', store: null, amount: 20000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'PENDING', daysBack: 6 },
    { userIdx: 2, siteIdx: 1, catIdx: 1, descRu: 'Шуруповёрт Makita + биты', descTr: 'Makita vidalama + uçlar', store: 'Леруа Мерлен', amount: 14500, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 17 },
    { userIdx: 3, siteIdx: 2, catIdx: 6, descRu: 'Печать чертежей А0', descTr: 'A0 çizim baskısı', store: null, amount: 2800, entry: 'MANUAL', receipt: 'MANUAL', approval: 'APPROVED', daysBack: 21 },
    { userIdx: 1, siteIdx: 0, catIdx: 0, descRu: 'Доски обрезные 50×150 — 5 м³', descTr: 'Biçilmiş kereste 50×150 — 5 m³', store: 'Петрович', amount: 67500, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 37 },
    { userIdx: 4, siteIdx: 2, catIdx: 3, descRu: 'Оплата сварщику за неделю', descTr: 'Kaynakçıya haftalık ödeme', store: null, amount: 42000, entry: 'MANUAL', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 9 },
    { userIdx: 5, siteIdx: 3, catIdx: 4, descRu: 'Обеды для рабочих', descTr: 'İşçiler için öğle yemeği', store: null, amount: 5600, entry: 'DEBT', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 44 },
    { userIdx: 7, siteIdx: 4, catIdx: 1, descRu: 'Набор инструментов для отделки', descTr: 'Dekorasyon alet seti', store: 'Касторама', amount: 11200, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 52 },
    { userIdx: 6, siteIdx: 0, catIdx: 2, descRu: 'Перевозка плитки на объект', descTr: 'Şantiyeye karo nakliyesi', store: null, amount: 4500, entry: 'PAYMENT', receipt: 'NO_RECEIPT', approval: 'APPROVED', daysBack: 8 },
    { userIdx: 0, siteIdx: 1, catIdx: 0, descRu: 'Электрокабель ВВГнг 500м', descTr: 'VVGng Elektrik kablosu 500m', store: 'Леруа Мерлен', amount: 38000, entry: 'RECEIPT', receipt: 'READ', approval: 'APPROVED', daysBack: 11 },
    { userIdx: 2, siteIdx: 2, catIdx: 5, descRu: 'Дизтопливо для погрузчика', descTr: 'Forklift için dizel yakıt', store: null, amount: 19500, entry: 'RECEIPT', receipt: 'PARTIAL', approval: 'APPROVED', daysBack: 23 },
  ];

  const expenseRows: ExpenseRow[] = expenseDefs.map((e) => {
    const amount = e.amount;
    const vatAmount = e.entry === 'RECEIPT' ? Math.round(amount * 0.2 * 100) / 100 : null;
    const total = vatAmount ? amount + vatAmount : amount;
    const isApproved = e.approval === 'APPROVED';
    return {
      userId: users[e.userIdx].id,
      siteId: sites[e.siteIdx].id,
      categoryId: categories[e.catIdx].id,
      descriptionRu: e.descRu,
      descriptionTr: e.descTr,
      storeName: e.store,
      amount,
      vatAmount,
      total,
      paymentMethod: e.store ? 'CARD' as const : 'CASH' as const,
      receiptStatus: e.receipt,
      entryType: e.entry,
      approvalStatus: e.approval,
      approvedBy: isApproved ? admin.id : null,
      approvedAt: isApproved ? daysAgo(e.daysBack - 1) : null,
      isDemo: true,
      createdAt: daysAgo(e.daysBack),
    };
  });

  await prisma.expense.createMany({ data: expenseRows });

  console.log(`  Created ${expenseRows.length} demo expenses`);

  // ========================================================================
  // 8. Debts (5)
  // ========================================================================
  console.log('  Creating demo debts …');

  const debt1 = await prisma.debt.create({
    data: {
      userId: users[1].id,   // Козлов
      siteId: sites[0].id,   // Site 1
      amount: 25000,
      reasonRu: 'Аванс за стройматериалы',
      reasonTr: 'İnşaat malzemesi avansı',
      createdByAdminId: admin.id,
      status: 'ACTIVE',
      isDemo: true,
      createdAt: daysAgo(20),
    },
  });

  const debt2 = await prisma.debt.create({
    data: {
      userId: users[2].id,   // Мамедов
      siteId: sites[1].id,   // Site 2
      amount: 15000,
      reasonRu: 'Предоплата за инструменты',
      reasonTr: 'Alet ön ödemesi',
      createdByAdminId: admin.id,
      status: 'PARTIALLY_PAID',
      isDemo: true,
      createdAt: daysAgo(30),
    },
  });

  const debt3 = await prisma.debt.create({
    data: {
      userId: users[4].id,   // Юсупов
      siteId: sites[2].id,   // Site 3
      amount: 8000,
      reasonRu: 'Аванс на транспорт',
      reasonTr: 'Nakliye avansı',
      createdByAdminId: admin.id,
      status: 'PAID',
      isDemo: true,
      createdAt: daysAgo(45),
    },
  });

  const debt4 = await prisma.debt.create({
    data: {
      userId: users[6].id,   // Ахмедов
      siteId: sites[0].id,   // Site 1
      amount: 12000,
      reasonRu: 'Задолженность за оборудование',
      reasonTr: 'Ekipman borcu',
      createdByAdminId: admin.id,
      status: 'ACTIVE',
      isDemo: true,
      createdAt: daysAgo(15),
    },
  });

  const debt5 = await prisma.debt.create({
    data: {
      userId: users[7].id,   // Волков
      siteId: sites[1].id,   // Site 2
      amount: 5000,
      reasonRu: 'Аванс',
      reasonTr: 'Avans',
      createdByAdminId: admin.id,
      status: 'PARTIALLY_PAID',
      isDemo: true,
      createdAt: daysAgo(25),
    },
  });

  // ========================================================================
  // 9. Debt Payments (for partially paid and paid debts)
  // ========================================================================
  console.log('  Creating debt payments …');

  // Debt 2 (Мамедов, 15000₽, partially paid) — one payment of 7000₽
  await prisma.debtPayment.create({
    data: {
      debtId: debt2.id,
      userId: users[2].id,
      amount: 7000,
      verifiedBy: admin.id,
      verifiedAt: daysAgo(18),
      createdAt: daysAgo(20),
    },
  });

  // Debt 3 (Юсупов, 8000₽, fully paid) — two payments: 5000 + 3000
  await prisma.debtPayment.createMany({
    data: [
      {
        debtId: debt3.id,
        userId: users[4].id,
        amount: 5000,
        verifiedBy: admin.id,
        verifiedAt: daysAgo(30),
        createdAt: daysAgo(35),
      },
      {
        debtId: debt3.id,
        userId: users[4].id,
        amount: 3000,
        verifiedBy: admin.id,
        verifiedAt: daysAgo(20),
        createdAt: daysAgo(22),
      },
    ],
  });

  // Debt 5 (Волков, 5000₽, partially paid) — one payment of 2000₽
  await prisma.debtPayment.create({
    data: {
      debtId: debt5.id,
      userId: users[7].id,
      amount: 2000,
      verifiedBy: admin.id,
      verifiedAt: daysAgo(12),
      createdAt: daysAgo(15),
    },
  });

  // ========================================================================
  // 10. Site Fund Operations (10)
  // ========================================================================
  console.log('  Creating site fund operations …');
  await prisma.siteFund.createMany({
    data: [
      // Top-ups for active sites
      {
        siteId: sites[0].id,
        amount: 2000000,
        operationType: 'TOP_UP',
        description: 'Первоначальное пополнение фонда ЖК "Новый Горизонт"',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(85),
      },
      {
        siteId: sites[0].id,
        amount: 500000,
        operationType: 'TOP_UP',
        description: 'Дополнительное финансирование на материалы',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(40),
      },
      {
        siteId: sites[1].id,
        amount: 1500000,
        operationType: 'TOP_UP',
        description: 'Первоначальное пополнение фонда "Прогресс"',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(80),
      },
      {
        siteId: sites[2].id,
        amount: 5000000,
        operationType: 'TOP_UP',
        description: 'Первоначальное пополнение фонда ТЦ "Мегаполис"',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(90),
      },
      {
        siteId: sites[2].id,
        amount: 1000000,
        operationType: 'TOP_UP',
        description: 'Дополнительное пополнение на строительные работы',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(50),
      },
      // Expense deductions
      {
        siteId: sites[0].id,
        amount: 350000,
        operationType: 'EXPENSE_DEDUCTION',
        description: 'Списание расходов за ноябрь',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(30),
      },
      {
        siteId: sites[1].id,
        amount: 220000,
        operationType: 'EXPENSE_DEDUCTION',
        description: 'Списание расходов за ноябрь',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(30),
      },
      {
        siteId: sites[2].id,
        amount: 680000,
        operationType: 'EXPENSE_DEDUCTION',
        description: 'Списание расходов за ноябрь',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(30),
      },
      // Transfer between sites: from site 1 → site 2
      {
        siteId: sites[0].id,
        amount: 200000,
        operationType: 'TRANSFER_OUT',
        description: 'Перевод средств в фонд "Прогресс"',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(15),
      },
      {
        siteId: sites[1].id,
        amount: 200000,
        operationType: 'TRANSFER_IN',
        description: 'Получение средств из фонда ЖК "Новый Горизонт"',
        performedBy: admin.id,
        isDemo: true,
        createdAt: daysAgo(15),
      },
    ],
  });

  console.log('✅ Seed completed successfully!');
  console.log(`   Admin: demo@admin.com / demo123`);
  console.log(`   Categories: ${categories.length}`);
  console.log(`   Sites: ${sites.length}`);
  console.log(`   Users: ${users.length}`);
  console.log(`   Expenses: ${expenseRows.length}`);
  console.log(`   Debts: 5`);
  console.log(`   Debt payments: 4`);
  console.log(`   Site fund operations: 10`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
