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
    const debtId = parseInt(id)

    const payments = await prisma.debtPayment.findMany({
      where: { debtId },
      include: {
        user: true,
        verifier: true,
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(payments)
  } catch (error) {
    console.error("GET /api/debts/[id]/payments error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(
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
    const { amount, paymentProofUrl } = body

    // Get the debt to find the userId
    const debt = await prisma.debt.findUnique({
      where: { id: debtId },
    })

    if (!debt) {
      return NextResponse.json({ error: "Debt not found" }, { status: 404 })
    }

    const payment = await prisma.debtPayment.create({
      data: {
        debtId,
        userId: debt.userId,
        amount: parseFloat(amount),
        paymentProofUrl: paymentProofUrl || null,
      },
      include: {
        user: true,
        verifier: true,
      },
    })

    await logAuditAction(session.id, "CREATE", "DEBT_PAYMENT", payment.id, {
      debtId,
      amount,
    })

    return NextResponse.json(payment, { status: 201 })
  } catch (error) {
    console.error("POST /api/debts/[id]/payments error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
