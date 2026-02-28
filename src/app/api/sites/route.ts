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
    const status = searchParams.get("status")

    const where: any = {}

    if (search) {
      where.OR = [
        { nameTr: { contains: search, mode: "insensitive" } },
        { nameRu: { contains: search, mode: "insensitive" } },
        { address: { contains: search, mode: "insensitive" } },
        { clientName: { contains: search, mode: "insensitive" } },
      ]
    }

    if (status) {
      where.status = status
    }

    const sites = await prisma.constructionSite.findMany({
      where,
      include: {
        _count: {
          select: {
            userAssignments: true,
          },
        },
        expenses: {
          select: {
            total: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    const result = sites.map((site) => {
      const expenseSum = site.expenses.reduce(
        (sum, exp) => sum + Number(exp.total),
        0
      )
      const { expenses, ...siteData } = site
      return {
        ...siteData,
        assignedUsersCount: site._count.userAssignments,
        totalExpenses: expenseSum,
      }
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error("GET /api/sites error:", error)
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
      nameTr,
      nameRu,
      address,
      clientName,
      budget,
      status,
      startDate,
      endDate,
      notes,
    } = body

    const site = await prisma.constructionSite.create({
      data: {
        nameTr,
        nameRu,
        address: address || null,
        clientName: clientName || null,
        budget: budget ? parseFloat(budget) : null,
        status: status || "ACTIVE",
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        notes: notes || null,
      },
    })

    await logAuditAction(session.id, "CREATE", "SITE", site.id, {
      nameTr,
      nameRu,
    })

    return NextResponse.json(site, { status: 201 })
  } catch (error) {
    console.error("POST /api/sites error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
