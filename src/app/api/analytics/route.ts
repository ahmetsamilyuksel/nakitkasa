import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const period = searchParams.get("period") || "30d"

    // Calculate date range based on period
    let dateFilter: Date | undefined
    const now = new Date()

    switch (period) {
      case "7d":
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case "30d":
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      case "90d":
        dateFilter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        break
      case "all":
        dateFilter = undefined
        break
      default:
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    }

    const dateWhere = dateFilter ? { createdAt: { gte: dateFilter } } : {}

    // Run all queries in parallel for performance
    const [
      approvedExpenses,
      topUpFunds,
      pendingCount,
      expensesWithRelations,
      recentExpenses,
      activeDebts,
      activeSitesCount,
    ] = await Promise.all([
      // Total approved expenses
      prisma.expense.findMany({
        where: {
          approvalStatus: "APPROVED",
          ...dateWhere,
        },
        select: {
          total: true,
          categoryId: true,
          siteId: true,
          userId: true,
          createdAt: true,
        },
      }),
      // Total income (TOP_UP fund operations)
      prisma.siteFund.aggregate({
        where: {
          operationType: "TOP_UP",
          ...dateWhere,
        },
        _sum: {
          amount: true,
        },
      }),
      // Pending expenses count
      prisma.expense.count({
        where: {
          approvalStatus: "PENDING",
        },
      }),
      // All expenses with relations for grouping
      prisma.expense.findMany({
        where: {
          approvalStatus: "APPROVED",
          ...dateWhere,
        },
        include: {
          category: true,
          site: true,
          user: true,
        },
      }),
      // Recent 10 expenses
      prisma.expense.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          user: true,
          site: true,
          category: true,
          approver: true,
        },
      }),
      // Total active debts
      prisma.debt.aggregate({
        where: {
          status: { in: ["ACTIVE", "PARTIALLY_PAID"] },
        },
        _sum: {
          amount: true,
        },
      }),
      // Active sites count
      prisma.constructionSite.count({
        where: { status: "ACTIVE" },
      }),
    ])

    // Calculate totalExpenses
    const totalExpenses = approvedExpenses.reduce(
      (sum, e) => sum + Number(e.total),
      0
    )

    // Calculate totalIncome
    const totalIncome = Number(topUpFunds._sum.amount || 0)

    // Expenses by category
    const categoryMap = new Map<
      number,
      { category: string; total: number; count: number }
    >()
    for (const expense of expensesWithRelations) {
      const key = expense.categoryId
      const existing = categoryMap.get(key)
      if (existing) {
        existing.total += Number(expense.total)
        existing.count += 1
      } else {
        categoryMap.set(key, {
          category: expense.category.nameTr,
          total: Number(expense.total),
          count: 1,
        })
      }
    }
    const expensesByCategory = Array.from(categoryMap.values()).sort(
      (a, b) => b.total - a.total
    )

    // Expenses by site
    const siteMap = new Map<
      number,
      { site: string; total: number; count: number }
    >()
    for (const expense of expensesWithRelations) {
      const key = expense.siteId
      const existing = siteMap.get(key)
      if (existing) {
        existing.total += Number(expense.total)
        existing.count += 1
      } else {
        siteMap.set(key, {
          site: expense.site.nameTr,
          total: Number(expense.total),
          count: 1,
        })
      }
    }
    const expensesBySite = Array.from(siteMap.values()).sort(
      (a, b) => b.total - a.total
    )

    // Expenses by user
    const userMap = new Map<
      number,
      { user: string; total: number; count: number }
    >()
    for (const expense of expensesWithRelations) {
      const key = expense.userId
      const existing = userMap.get(key)
      if (existing) {
        existing.total += Number(expense.total)
        existing.count += 1
      } else {
        userMap.set(key, {
          user: expense.user.fullNameTr,
          total: Number(expense.total),
          count: 1,
        })
      }
    }
    const expensesByUser = Array.from(userMap.values()).sort(
      (a, b) => b.total - a.total
    )

    // Monthly trend
    const monthlyMap = new Map<string, number>()
    for (const expense of approvedExpenses) {
      const date = new Date(expense.createdAt)
      const monthKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`
      const existing = monthlyMap.get(monthKey) || 0
      monthlyMap.set(monthKey, existing + Number(expense.total))
    }
    const monthlyTrend = Array.from(monthlyMap.entries())
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month))

    // Total debts
    const totalDebts = Number(activeDebts._sum.amount || 0)

    return NextResponse.json({
      totalExpenses,
      totalIncome,
      pendingCount,
      expensesByCategory,
      expensesBySite,
      expensesByUser,
      monthlyTrend,
      recentExpenses,
      totalDebts,
      activeSitesCount,
    })
  } catch (error) {
    console.error("GET /api/analytics error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
