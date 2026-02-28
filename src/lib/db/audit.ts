import { prisma } from "@/lib/db/prisma"

export async function logAuditAction(
  adminId: number,
  action: string,
  entityType: string,
  entityId?: number,
  details?: any
) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId,
        action,
        entityType,
        entityId: entityId ?? null,
        details: details ?? null,
      },
    })
  } catch (error) {
    console.error("Failed to create audit log:", error)
  }
}
