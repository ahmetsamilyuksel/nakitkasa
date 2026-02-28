import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search")
    const siteId = searchParams.get("siteId")
    const userId = searchParams.get("userId")
    const categoryId = searchParams.get("categoryId")
    const entryType = searchParams.get("entryType")
    const approvalStatus = searchParams.get("approvalStatus")
    const receiptStatus = searchParams.get("receiptStatus")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")

    const where: any = {}

    if (search) {
      where.OR = [
        { descriptionTr: { contains: search, mode: "insensitive" } },
        { descriptionRu: { contains: search, mode: "insensitive" } },
        { storeName: { contains: search, mode: "insensitive" } },
        { receiptNumber: { contains: search, mode: "insensitive" } },
      ]
    }

    if (siteId) {
      where.siteId = parseInt(siteId)
    }

    if (userId) {
      where.userId = parseInt(userId)
    }

    if (categoryId) {
      where.categoryId = parseInt(categoryId)
    }

    if (entryType) {
      where.entryType = entryType
    }

    if (approvalStatus) {
      where.approvalStatus = approvalStatus
    }

    if (receiptStatus) {
      where.receiptStatus = receiptStatus
    }

    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom)
      }
      if (dateTo) {
        where.createdAt.lte = new Date(dateTo)
      }
    }

    const skip = (page - 1) * limit

    const [data, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: {
          user: true,
          site: true,
          category: true,
          approver: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.expense.count({ where }),
    ])

    return NextResponse.json({ data, total, page, limit })
  } catch (error) {
    console.error("GET /api/expenses error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const {
      userId,
      siteId,
      categoryId,
      descriptionTr,
      descriptionRu,
      storeName,
      amount,
      vatAmount,
      total,
      paymentMethod,
      receiptNumber,
      receiptImageUrl,
      receiptStatus,
      entryType,
      approvalStatus,
      rawOcrText,
      aiParsedData,
      notes,
      isDemo,
    } = body

    const parsedAmount = parseFloat(amount)
    const parsedVat = vatAmount ? parseFloat(vatAmount) : null
    const calculatedTotal = total
      ? parseFloat(total)
      : parsedAmount + (parsedVat || 0)

    const expense = await prisma.expense.create({
      data: {
        userId,
        siteId,
        categoryId,
        descriptionTr: descriptionTr || null,
        descriptionRu: descriptionRu || null,
        storeName: storeName || null,
        amount: parsedAmount,
        vatAmount: parsedVat,
        total: calculatedTotal,
        paymentMethod: paymentMethod || "CASH",
        receiptNumber: receiptNumber || null,
        receiptImageUrl: receiptImageUrl || null,
        receiptStatus: receiptStatus || "NO_RECEIPT",
        entryType,
        approvalStatus: approvalStatus || "PENDING",
        rawOcrText: rawOcrText || null,
        aiParsedData: aiParsedData || null,
        notes: notes || null,
        isDemo: isDemo || false,
      },
      include: {
        user: true,
        site: true,
        category: true,
        approver: true,
      },
    })

    await logAuditAction(session.id, "CREATE", "EXPENSE", expense.id, {
      userId,
      siteId,
      categoryId,
      total: calculatedTotal,
    })

    return NextResponse.json(expense, { status: 201 })
  } catch (error) {
    console.error("POST /api/expenses error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
