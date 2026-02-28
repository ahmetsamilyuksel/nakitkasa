import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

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
    const categoryId = parseInt(id)
    const body = await req.json()
    const { nameTr, nameRu, nameEn, icon, sortOrder, isActive } = body

    const category = await prisma.expenseCategory.update({
      where: { id: categoryId },
      data: {
        ...(nameTr !== undefined && { nameTr }),
        ...(nameRu !== undefined && { nameRu }),
        ...(nameEn !== undefined && { nameEn }),
        ...(icon !== undefined && { icon: icon || null }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(isActive !== undefined && { isActive }),
      },
    })

    await logAuditAction(session.id, "UPDATE", "CATEGORY", categoryId, body)

    return NextResponse.json(category)
  } catch (error) {
    console.error("PUT /api/categories/[id] error:", error)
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
    const categoryId = parseInt(id)

    // Check if any expenses reference this category
    const expenseCount = await prisma.expense.count({
      where: { categoryId },
    })

    if (expenseCount > 0) {
      return NextResponse.json(
        {
          error: "Cannot delete category that has expenses associated with it",
          expenseCount,
        },
        { status: 400 }
      )
    }

    await prisma.expenseCategory.delete({
      where: { id: categoryId },
    })

    await logAuditAction(session.id, "DELETE", "CATEGORY", categoryId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/categories/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
