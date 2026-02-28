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
    const userId = searchParams.get("userId")
    const siteId = searchParams.get("siteId")
    const status = searchParams.get("status")

    const where: any = {}

    if (userId) {
      where.userId = parseInt(userId)
    }

    if (siteId) {
      where.siteId = parseInt(siteId)
    }

    if (status) {
      where.status = status
    }

    const debts = await prisma.debt.findMany({
      where,
      include: {
        user: true,
        site: true,
        createdByAdmin: true,
        payments: {
          select: {
            amount: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    const result = debts.map((debt) => {
      const totalPaid = debt.payments.reduce(
        (sum, p) => sum + Number(p.amount),
        0
      )
      const { payments, ...debtData } = debt
      return {
        ...debtData,
        totalPaid,
        remaining: Number(debt.amount) - totalPaid,
      }
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error("GET /api/debts error:", error)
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
    const { userId, siteId, amount, reasonTr, reasonRu } = body

    const debt = await prisma.debt.create({
      data: {
        userId,
        siteId,
        amount: parseFloat(amount),
        reasonTr: reasonTr || null,
        reasonRu: reasonRu || null,
        createdByAdminId: session.id,
        isDemo: false,
      },
      include: {
        user: true,
        site: true,
        createdByAdmin: true,
      },
    })

    await logAuditAction(session.id, "CREATE", "DEBT", debt.id, {
      userId,
      siteId,
      amount,
    })

    return NextResponse.json(debt, { status: 201 })
  } catch (error) {
    console.error("POST /api/debts error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
