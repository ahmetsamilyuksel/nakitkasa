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

    const expense = await prisma.expense.findUnique({
      where: { id: parseInt(id) },
      include: {
        user: true,
        site: true,
        category: true,
        approver: true,
      },
    })

    if (!expense) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 })
    }

    return NextResponse.json(expense)
  } catch (error) {
    console.error("GET /api/expenses/[id] error:", error)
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
    const expenseId = parseInt(id)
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
    } = body

    // Check if approval status is changing
    const existing = await prisma.expense.findUnique({
      where: { id: expenseId },
    })

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 })
    }

    const approvalChanged =
      approvalStatus !== undefined &&
      approvalStatus !== existing.approvalStatus

    const data: any = {}

    if (userId !== undefined) data.userId = userId
    if (siteId !== undefined) data.siteId = siteId
    if (categoryId !== undefined) data.categoryId = categoryId
    if (descriptionTr !== undefined) data.descriptionTr = descriptionTr || null
    if (descriptionRu !== undefined) data.descriptionRu = descriptionRu || null
    if (storeName !== undefined) data.storeName = storeName || null
    if (amount !== undefined) data.amount = parseFloat(amount)
    if (vatAmount !== undefined)
      data.vatAmount = vatAmount ? parseFloat(vatAmount) : null
    if (total !== undefined) data.total = parseFloat(total)
    if (paymentMethod !== undefined) data.paymentMethod = paymentMethod
    if (receiptNumber !== undefined) data.receiptNumber = receiptNumber || null
    if (receiptImageUrl !== undefined)
      data.receiptImageUrl = receiptImageUrl || null
    if (receiptStatus !== undefined) data.receiptStatus = receiptStatus
    if (entryType !== undefined) data.entryType = entryType
    if (approvalStatus !== undefined) data.approvalStatus = approvalStatus
    if (rawOcrText !== undefined) data.rawOcrText = rawOcrText || null
    if (aiParsedData !== undefined) data.aiParsedData = aiParsedData || null
    if (notes !== undefined) data.notes = notes || null

    // Set approvedBy and approvedAt when approval status changes
    if (approvalChanged) {
      if (
        approvalStatus === "APPROVED" ||
        approvalStatus === "REJECTED"
      ) {
        data.approvedBy = session.id
        data.approvedAt = new Date()
      } else {
        data.approvedBy = null
        data.approvedAt = null
      }
    }

    // Recalculate total if amount or vatAmount changed but total not provided
    if (
      (amount !== undefined || vatAmount !== undefined) &&
      total === undefined
    ) {
      const newAmount =
        amount !== undefined ? parseFloat(amount) : Number(existing.amount)
      const newVat =
        vatAmount !== undefined
          ? vatAmount
            ? parseFloat(vatAmount)
            : 0
          : Number(existing.vatAmount || 0)
      data.total = newAmount + newVat
    }

    const expense = await prisma.expense.update({
      where: { id: expenseId },
      data,
      include: {
        user: true,
        site: true,
        category: true,
        approver: true,
      },
    })

    await logAuditAction(session.id, "UPDATE", "EXPENSE", expenseId, body)

    return NextResponse.json(expense)
  } catch (error) {
    console.error("PUT /api/expenses/[id] error:", error)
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
    const expenseId = parseInt(id)

    await prisma.expense.delete({
      where: { id: expenseId },
    })

    await logAuditAction(session.id, "DELETE", "EXPENSE", expenseId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/expenses/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
