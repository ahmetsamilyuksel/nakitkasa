import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Delete all demo data (where isDemo = true)
    const [deletedExpenses, deletedDebts, deletedFunds] = await Promise.all([
      prisma.expense.deleteMany({
        where: { isDemo: true },
      }),
      prisma.debt.deleteMany({
        where: { isDemo: true },
      }),
      prisma.siteFund.deleteMany({
        where: { isDemo: true },
      }),
    ])

    const totalDeleted =
      deletedExpenses.count + deletedDebts.count + deletedFunds.count

    await logAuditAction(session.id, "DELETE_DEMO_DATA", "SYSTEM", undefined, {
      deletedExpenses: deletedExpenses.count,
      deletedDebts: deletedDebts.count,
      deletedFunds: deletedFunds.count,
      totalDeleted,
    })

    return NextResponse.json({
      success: true,
      deleted: {
        expenses: deletedExpenses.count,
        debts: deletedDebts.count,
        funds: deletedFunds.count,
        total: totalDeleted,
      },
    })
  } catch (error) {
    console.error("DELETE /api/settings/demo-data error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
