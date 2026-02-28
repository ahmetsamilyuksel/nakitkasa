import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const site = await prisma.constructionSite.findUnique({
      where: { id: parseInt(id) },
      include: {
        userAssignments: {
          include: {
            user: true,
          },
        },
        expenses: {
          select: {
            total: true,
            approvalStatus: true,
          },
        },
      },
    })

    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 })
    }

    const expenseSummary = {
      totalExpenses: site.expenses.reduce(
        (sum, exp) => sum + Number(exp.total),
        0
      ),
      approvedExpenses: site.expenses
        .filter((e) => e.approvalStatus === "APPROVED")
        .reduce((sum, exp) => sum + Number(exp.total), 0),
      pendingExpenses: site.expenses
        .filter((e) => e.approvalStatus === "PENDING")
        .reduce((sum, exp) => sum + Number(exp.total), 0),
      expenseCount: site.expenses.length,
    }

    const { expenses, ...siteData } = site

    return NextResponse.json({
      ...siteData,
      expenseSummary,
    })
  } catch (error) {
    console.error("GET /api/sites/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const siteId = parseInt(id)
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

    const site = await prisma.constructionSite.update({
      where: { id: siteId },
      data: {
        ...(nameTr !== undefined && { nameTr }),
        ...(nameRu !== undefined && { nameRu }),
        ...(address !== undefined && { address: address || null }),
        ...(clientName !== undefined && { clientName: clientName || null }),
        ...(budget !== undefined && { budget: budget ? parseFloat(budget) : null }),
        ...(status !== undefined && { status }),
        ...(startDate !== undefined && {
          startDate: startDate ? new Date(startDate) : null,
        }),
        ...(endDate !== undefined && {
          endDate: endDate ? new Date(endDate) : null,
        }),
        ...(notes !== undefined && { notes: notes || null }),
      },
    })

    await logAuditAction(session.id, "UPDATE", "SITE", siteId, body)

    return NextResponse.json(site)
  } catch (error) {
    console.error("PUT /api/sites/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const siteId = parseInt(id)

    await prisma.constructionSite.delete({
      where: { id: siteId },
    })

    await logAuditAction(session.id, "DELETE", "SITE", siteId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/sites/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
