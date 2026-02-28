import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const sites = await prisma.constructionSite.findMany({
      select: {
        id: true,
        nameTr: true,
        nameRu: true,
        siteFunds: {
          select: {
            amount: true,
            operationType: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    const summary = sites.map((site) => {
      let totalTopUp = 0
      let totalExpenseDeduction = 0
      let totalTransferIn = 0
      let totalTransferOut = 0

      for (const fund of site.siteFunds) {
        const amount = Number(fund.amount)
        switch (fund.operationType) {
          case "TOP_UP":
            totalTopUp += amount
            break
          case "EXPENSE_DEDUCTION":
            totalExpenseDeduction += amount
            break
          case "TRANSFER_IN":
            totalTransferIn += amount
            break
          case "TRANSFER_OUT":
            totalTransferOut += amount
            break
        }
      }

      const balance =
        totalTopUp +
        totalTransferIn -
        totalExpenseDeduction -
        totalTransferOut

      return {
        siteId: site.id,
        siteNameTr: site.nameTr,
        siteNameRu: site.nameRu,
        totalTopUp,
        totalExpenseDeduction,
        totalTransferIn,
        totalTransferOut,
        balance,
      }
    })

    return NextResponse.json(summary)
  } catch (error) {
    console.error("GET /api/funds/summary error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
