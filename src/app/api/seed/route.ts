import { NextRequest, NextResponse } from "next/server"
import { getSessionFromRequest } from "@/lib/auth"
import { prisma } from "@/lib/db/prisma"
import bcrypt from "bcryptjs"

// Inline seed logic since we cannot directly import the seed script
// (it creates its own PrismaClient and calls main/disconnect)

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Clear existing data in reverse dependency order
    await prisma.auditLog.deleteMany()
    await prisma.debtPayment.deleteMany()
    await prisma.debt.deleteMany()
    await prisma.siteFund.deleteMany()
    await prisma.expense.deleteMany()
    await prisma.userSiteAssignment.deleteMany()
    await prisma.expenseCategory.deleteMany()
    await prisma.user.deleteMany()
    await prisma.constructionSite.deleteMany()
    await prisma.admin.deleteMany()
    await prisma.appSetting.deleteMany()

    // Create demo admin
    const passwordHash = await bcrypt.hash("demo123", 10)
    const admin = await prisma.admin.create({
      data: {
        email: "demo@admin.com",
        passwordHash,
        name: "Demo Admin",
        role: "SUPER_ADMIN",
      },
    })

    // Create expense categories
    const categoriesData = [
      { nameTr: "İnşaat Malzemesi", nameRu: "Строительные материалы", nameEn: "Building Materials", icon: "🧱", sortOrder: 1 },
      { nameTr: "Alet & Ekipman", nameRu: "Инструменты и оборудование", nameEn: "Tools & Equipment", icon: "🔧", sortOrder: 2 },
      { nameTr: "Nakliye", nameRu: "Транспортировка", nameEn: "Transportation", icon: "🚛", sortOrder: 3 },
      { nameTr: "İşçilik Ödemesi", nameRu: "Оплата работ", nameEn: "Labor Payment", icon: "👷", sortOrder: 4 },
      { nameTr: "Yemek & İaşe", nameRu: "Питание", nameEn: "Food & Catering", icon: "🍽️", sortOrder: 5 },
      { nameTr: "Yakıt", nameRu: "Топливо", nameEn: "Fuel", icon: "⛽", sortOrder: 6 },
      { nameTr: "Ofis Giderleri", nameRu: "Офисные расходы", nameEn: "Office Expenses", icon: "🏢", sortOrder: 7 },
      { nameTr: "Kira", nameRu: "Аренда", nameEn: "Rent", icon: "🏠", sortOrder: 8 },
      { nameTr: "Vergi & Harç", nameRu: "Налоги и сборы", nameEn: "Taxes & Fees", icon: "📋", sortOrder: 9 },
      { nameTr: "Diğer", nameRu: "Прочее", nameEn: "Other", icon: "📦", sortOrder: 10 },
    ]

    const categories: { id: number }[] = []
    for (const c of categoriesData) {
      const cat = await prisma.expenseCategory.create({ data: c })
      categories.push(cat)
    }

    // Create construction sites
    const sitesData = [
      { nameRu: 'ЖК "Новый Горизонт"', nameTr: "Yeni Ufuk Konutları", address: "ул. Строителей, 15", clientName: 'ООО "ГоризонтСтрой"', budget: 15000000, status: "ACTIVE" as const, startDate: daysAgo(120) },
      { nameRu: 'Офисный центр "Прогресс"', nameTr: "Progress İş Merkezi", address: "пр. Ленина, 42", clientName: 'АО "Прогресс"', budget: 8000000, status: "ACTIVE" as const, startDate: daysAgo(90) },
      { nameRu: 'ТЦ "Мегаполис"', nameTr: "Megapolis AVM", address: "ул. Торговая, 1", clientName: 'ООО "Мегаполис Групп"', budget: 25000000, status: "ACTIVE" as const, startDate: daysAgo(150) },
      { nameRu: "Школа №15 реконструкция", nameTr: "15 No'lu Okul Renovasyonu", address: "ул. Школьная, 8", clientName: "Администрация города", budget: 5000000, status: "PAUSED" as const, startDate: daysAgo(200) },
      { nameRu: "Частный дом Петровых", nameTr: "Petrov Özel Evi", address: "пос. Солнечный, д. 24", clientName: "Петров А.В.", budget: 3000000, status: "COMPLETED" as const, startDate: daysAgo(300), endDate: daysAgo(30) },
    ]

    const sites: { id: number }[] = []
    for (const s of sitesData) {
      const site = await prisma.constructionSite.create({ data: s })
      sites.push(site)
    }

    // Create users
    const usersData = [
      { fullNameRu: "Иванов Сергей", fullNameTr: "Sergey İvanov", role: "FOREMAN" as const, phone: "+7-900-111-2233" },
      { fullNameRu: "Козлов Дмитрий", fullNameTr: "Dmitriy Kozlov", role: "WORKER" as const, phone: "+7-900-222-3344" },
      { fullNameRu: "Мамедов Али", fullNameTr: "Ali Mamedov", role: "WORKER" as const, phone: "+7-900-333-4455" },
      { fullNameRu: "Петрова Анна", fullNameTr: "Anna Petrova", role: "MANAGER" as const, phone: "+7-900-444-5566" },
      { fullNameRu: "Юсупов Рустам", fullNameTr: "Rustam Yusupov", role: "WORKER" as const, phone: "+7-900-555-6677" },
      { fullNameRu: "Кузнецов Павел", fullNameTr: "Pavel Kuznetsov", role: "FOREMAN" as const, phone: "+7-900-666-7788" },
      { fullNameRu: "Ахмедов Тимур", fullNameTr: "Timur Ahmedov", role: "WORKER" as const, phone: "+7-900-777-8899" },
      { fullNameRu: "Волков Андрей", fullNameTr: "Andrey Volkov", role: "WORKER" as const, phone: "+7-900-888-9900" },
    ]

    const users: { id: number }[] = []
    for (const u of usersData) {
      const user = await prisma.user.create({ data: u })
      users.push(user)
    }

    // User-site assignments
    const assignments: [number, number[]][] = [
      [0, [0, 1]],
      [1, [0]],
      [2, [1, 2]],
      [3, [0, 1, 2]],
      [4, [2]],
      [5, [3, 4]],
      [6, [0, 2]],
      [7, [1, 4]],
    ]

    const assignmentRows = assignments.flatMap(([userIdx, siteIdxs]) =>
      siteIdxs.map((siteIdx) => ({
        userId: users[userIdx].id,
        siteId: sites[siteIdx].id,
      }))
    )

    await prisma.userSiteAssignment.createMany({ data: assignmentRows })

    // Create demo expenses
    const expenseDefs = [
      { userIdx: 0, siteIdx: 0, catIdx: 0, descRu: "Цемент М500 50 мешков", descTr: "M500 Cimento 50 torba", store: "Леруа Мерлен", amount: 45000, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 2 },
      { userIdx: 0, siteIdx: 0, catIdx: 0, descRu: "Кирпич облицовочный 2000 шт", descTr: "Tugla 2000 adet", store: "Петрович", amount: 78000, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 5 },
      { userIdx: 1, siteIdx: 0, catIdx: 1, descRu: "Перфоратор Bosch GBH 2-26", descTr: "Bosch GBH 2-26 Kirici Delici", store: "OBI", amount: 12500, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 8 },
      { userIdx: 1, siteIdx: 0, catIdx: 2, descRu: "Доставка арматуры с базы", descTr: "Demir donati teslimati", store: null, amount: 8500, entry: "MANUAL" as const, receipt: "NO_RECEIPT" as const, approval: "APPROVED" as const, daysBack: 10 },
      { userIdx: 6, siteIdx: 0, catIdx: 3, descRu: "Оплата электрику за неделю", descTr: "Elektrikci haftalik odeme", store: null, amount: 35000, entry: "MANUAL" as const, receipt: "NO_RECEIPT" as const, approval: "APPROVED" as const, daysBack: 3 },
      { userIdx: 0, siteIdx: 0, catIdx: 4, descRu: "Обеды для бригады 15 чел", descTr: "Ekip ogle yemegi 15 kisi", store: null, amount: 7500, entry: "MANUAL" as const, receipt: "MANUAL" as const, approval: "APPROVED" as const, daysBack: 1 },
      { userIdx: 6, siteIdx: 0, catIdx: 5, descRu: "Дизельное топливо для генератора", descTr: "Jenerator icin dizel yakit", store: null, amount: 15000, entry: "RECEIPT" as const, receipt: "PARTIAL" as const, approval: "PENDING" as const, daysBack: 4 },
      { userIdx: 2, siteIdx: 1, catIdx: 0, descRu: "Гипсокартон KNAUF 200 листов", descTr: "KNAUF Alcipan 200 levha", store: "Петрович", amount: 64000, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 6 },
      { userIdx: 2, siteIdx: 2, catIdx: 0, descRu: "Стальные балки 12м — 30 шт", descTr: "Celik kiris 12m — 30 adet", store: "СтройМастер", amount: 150000, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 18 },
      { userIdx: 4, siteIdx: 2, catIdx: 0, descRu: "Бетон М300 — 20 кубов", descTr: "M300 Beton — 20 m3", store: null, amount: 140000, entry: "MANUAL" as const, receipt: "NO_RECEIPT" as const, approval: "APPROVED" as const, daysBack: 22 },
      { userIdx: 5, siteIdx: 3, catIdx: 0, descRu: "Штукатурка Ротбанд 200 мешков", descTr: "Rotband siva 200 torba", store: "Касторама", amount: 52000, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 45 },
      { userIdx: 5, siteIdx: 4, catIdx: 0, descRu: "Черепица кровельная 150 м2", descTr: "Cati kiremidi 150 m2", store: "СтройМастер", amount: 112000, entry: "RECEIPT" as const, receipt: "READ" as const, approval: "APPROVED" as const, daysBack: 60 },
    ]

    const expenseRows = expenseDefs.map((e) => {
      const amount = e.amount
      const vatAmount = e.entry === "RECEIPT" ? Math.round(amount * 0.2 * 100) / 100 : null
      const total = vatAmount ? amount + vatAmount : amount
      const isApproved = e.approval === "APPROVED"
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
        paymentMethod: e.store ? ("CARD" as const) : ("CASH" as const),
        receiptStatus: e.receipt,
        entryType: e.entry,
        approvalStatus: e.approval,
        approvedBy: isApproved ? admin.id : null,
        approvedAt: isApproved ? daysAgo(e.daysBack - 1) : null,
        isDemo: true,
        createdAt: daysAgo(e.daysBack),
      }
    })

    await prisma.expense.createMany({ data: expenseRows })

    // Create demo debts
    const debt1 = await prisma.debt.create({
      data: { userId: users[1].id, siteId: sites[0].id, amount: 25000, reasonRu: "Аванс за стройматериалы", reasonTr: "Insaat malzemesi avansi", createdByAdminId: admin.id, status: "ACTIVE", isDemo: true, createdAt: daysAgo(20) },
    })
    const debt2 = await prisma.debt.create({
      data: { userId: users[2].id, siteId: sites[1].id, amount: 15000, reasonRu: "Предоплата за инструменты", reasonTr: "Alet on odemesi", createdByAdminId: admin.id, status: "PARTIALLY_PAID", isDemo: true, createdAt: daysAgo(30) },
    })
    const debt3 = await prisma.debt.create({
      data: { userId: users[4].id, siteId: sites[2].id, amount: 8000, reasonRu: "Аванс на транспорт", reasonTr: "Nakliye avansi", createdByAdminId: admin.id, status: "PAID", isDemo: true, createdAt: daysAgo(45) },
    })
    await prisma.debt.create({
      data: { userId: users[6].id, siteId: sites[0].id, amount: 12000, reasonRu: "Задолженность за оборудование", reasonTr: "Ekipman borcu", createdByAdminId: admin.id, status: "ACTIVE", isDemo: true, createdAt: daysAgo(15) },
    })
    const debt5 = await prisma.debt.create({
      data: { userId: users[7].id, siteId: sites[1].id, amount: 5000, reasonRu: "Аванс", reasonTr: "Avans", createdByAdminId: admin.id, status: "PARTIALLY_PAID", isDemo: true, createdAt: daysAgo(25) },
    })

    // Create debt payments
    await prisma.debtPayment.create({
      data: { debtId: debt2.id, userId: users[2].id, amount: 7000, verifiedBy: admin.id, verifiedAt: daysAgo(18), createdAt: daysAgo(20) },
    })
    await prisma.debtPayment.createMany({
      data: [
        { debtId: debt3.id, userId: users[4].id, amount: 5000, verifiedBy: admin.id, verifiedAt: daysAgo(30), createdAt: daysAgo(35) },
        { debtId: debt3.id, userId: users[4].id, amount: 3000, verifiedBy: admin.id, verifiedAt: daysAgo(20), createdAt: daysAgo(22) },
      ],
    })
    await prisma.debtPayment.create({
      data: { debtId: debt5.id, userId: users[7].id, amount: 2000, verifiedBy: admin.id, verifiedAt: daysAgo(12), createdAt: daysAgo(15) },
    })

    // Create site fund operations
    await prisma.siteFund.createMany({
      data: [
        { siteId: sites[0].id, amount: 2000000, operationType: "TOP_UP", description: "Initial fund top-up", performedBy: admin.id, isDemo: true, createdAt: daysAgo(85) },
        { siteId: sites[0].id, amount: 500000, operationType: "TOP_UP", description: "Additional materials funding", performedBy: admin.id, isDemo: true, createdAt: daysAgo(40) },
        { siteId: sites[1].id, amount: 1500000, operationType: "TOP_UP", description: "Initial fund top-up", performedBy: admin.id, isDemo: true, createdAt: daysAgo(80) },
        { siteId: sites[2].id, amount: 5000000, operationType: "TOP_UP", description: "Initial fund top-up", performedBy: admin.id, isDemo: true, createdAt: daysAgo(90) },
        { siteId: sites[2].id, amount: 1000000, operationType: "TOP_UP", description: "Additional construction funding", performedBy: admin.id, isDemo: true, createdAt: daysAgo(50) },
        { siteId: sites[0].id, amount: 350000, operationType: "EXPENSE_DEDUCTION", description: "November expense deduction", performedBy: admin.id, isDemo: true, createdAt: daysAgo(30) },
        { siteId: sites[1].id, amount: 220000, operationType: "EXPENSE_DEDUCTION", description: "November expense deduction", performedBy: admin.id, isDemo: true, createdAt: daysAgo(30) },
        { siteId: sites[2].id, amount: 680000, operationType: "EXPENSE_DEDUCTION", description: "November expense deduction", performedBy: admin.id, isDemo: true, createdAt: daysAgo(30) },
        { siteId: sites[0].id, amount: 200000, operationType: "TRANSFER_OUT", description: "Transfer to Progress fund", performedBy: admin.id, isDemo: true, createdAt: daysAgo(15) },
        { siteId: sites[1].id, amount: 200000, operationType: "TRANSFER_IN", description: "Transfer from Yeni Ufuk fund", performedBy: admin.id, isDemo: true, createdAt: daysAgo(15) },
      ],
    })

    return NextResponse.json({
      success: true,
      message: "Database seeded successfully",
      data: {
        admin: { email: "demo@admin.com", password: "demo123" },
        categories: categories.length,
        sites: sites.length,
        users: users.length,
        expenses: expenseRows.length,
        debts: 5,
        debtPayments: 4,
        siteFunds: 10,
      },
    })
  } catch (error) {
    console.error("POST /api/seed error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
