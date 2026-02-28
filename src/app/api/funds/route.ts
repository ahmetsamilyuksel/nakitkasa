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
    const siteId = searchParams.get("siteId")
    const operationType = searchParams.get("operationType")

    const where: any = {}

    if (siteId) {
      where.siteId = parseInt(siteId)
    }

    if (operationType) {
      where.operationType = operationType
    }

    const funds = await prisma.siteFund.findMany({
      where,
      include: {
        site: true,
        performer: true,
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(funds)
  } catch (error) {
    console.error("GET /api/funds error:", error)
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
    const { siteId, amount, operationType, description } = body

    const fund = await prisma.siteFund.create({
      data: {
        siteId,
        amount: parseFloat(amount),
        operationType,
        description: description || null,
        performedBy: session.id,
      },
      include: {
        site: true,
        performer: true,
      },
    })

    await logAuditAction(session.id, "CREATE", "SITE_FUND", fund.id, {
      siteId,
      amount,
      operationType,
    })

    return NextResponse.json(fund, { status: 201 })
  } catch (error) {
    console.error("POST /api/funds error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
