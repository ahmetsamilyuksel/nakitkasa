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

    const debt = await prisma.debt.findUnique({
      where: { id: parseInt(id) },
      include: {
        user: true,
        site: true,
        createdByAdmin: true,
        payments: {
          include: {
            user: true,
            verifier: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    })

    if (!debt) {
      return NextResponse.json({ error: "Debt not found" }, { status: 404 })
    }

    const totalPaid = debt.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0
    )

    return NextResponse.json({
      ...debt,
      totalPaid,
      remaining: Number(debt.amount) - totalPaid,
    })
  } catch (error) {
    console.error("GET /api/debts/[id] error:", error)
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
    const debtId = parseInt(id)
    const body = await req.json()
    const { status, amount, reasonTr, reasonRu } = body

    const data: any = {}

    if (status !== undefined) data.status = status
    if (amount !== undefined) data.amount = parseFloat(amount)
    if (reasonTr !== undefined) data.reasonTr = reasonTr || null
    if (reasonRu !== undefined) data.reasonRu = reasonRu || null

    const debt = await prisma.debt.update({
      where: { id: debtId },
      data,
      include: {
        user: true,
        site: true,
        createdByAdmin: true,
      },
    })

    await logAuditAction(session.id, "UPDATE", "DEBT", debtId, body)

    return NextResponse.json(debt)
  } catch (error) {
    console.error("PUT /api/debts/[id] error:", error)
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
    const debtId = parseInt(id)

    await prisma.debt.delete({
      where: { id: debtId },
    })

    await logAuditAction(session.id, "DELETE", "DEBT", debtId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/debts/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
