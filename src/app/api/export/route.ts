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
    const search = searchParams.get("search")
    const siteId = searchParams.get("siteId")
    const userId = searchParams.get("userId")
    const categoryId = searchParams.get("categoryId")
    const entryType = searchParams.get("entryType")
    const approvalStatus = searchParams.get("approvalStatus")
    const receiptStatus = searchParams.get("receiptStatus")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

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

    const expenses = await prisma.expense.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            fullNameTr: true,
            fullNameRu: true,
          },
        },
        site: {
          select: {
            id: true,
            nameTr: true,
            nameRu: true,
          },
        },
        category: {
          select: {
            id: true,
            nameTr: true,
            nameRu: true,
            nameEn: true,
          },
        },
        approver: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(expenses)
  } catch (error) {
    console.error("GET /api/export error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
