import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { ids, approvalStatus } = body

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "ids must be a non-empty array" },
        { status: 400 }
      )
    }

    if (!approvalStatus) {
      return NextResponse.json(
        { error: "approvalStatus is required" },
        { status: 400 }
      )
    }

    const result = await prisma.expense.updateMany({
      where: {
        id: { in: ids },
      },
      data: {
        approvalStatus,
        approvedBy: session.id,
        approvedAt: new Date(),
      },
    })

    await logAuditAction(session.id, "BULK_UPDATE", "EXPENSE", undefined, {
      ids,
      approvalStatus,
      count: result.count,
    })

    return NextResponse.json({
      success: true,
      count: result.count,
    })
  } catch (error) {
    console.error("PUT /api/expenses/bulk error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
