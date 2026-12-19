import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { PermissionCategory } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      actorUserId?: string;
      studentIds?: string[];
      category?: PermissionCategory;
      destination?: string;
      reason?: string;
      exitAt?: string;
      expectedReturnAt?: string;
    };

    const studentIds = Array.from(new Set(body.studentIds ?? [])).filter(Boolean);
    if (
      studentIds.length === 0 ||
      !body.category ||
      !body.destination?.trim() ||
      !body.reason?.trim()
    ) {
      return NextResponse.json(
        { error: "Data perizinan belum lengkap." },
        { status: 400 }
      );
    }

    const exitDate = body.exitAt ? new Date(body.exitAt) : new Date();
    const expectedDate = body.expectedReturnAt
      ? new Date(body.expectedReturnAt)
      : new Date();
    const destination = body.destination.trim();
    const reason = body.reason.trim();
    const category = body.category;

    const actor = body.actorUserId
      ? await prisma.user.findUnique({
          where: { id: body.actorUserId },
          select: { id: true },
        })
      : null;

    await prisma.$transaction(async (tx) => {
      await tx.permission.createMany({
        data: studentIds.map((studentId) => ({
          studentId,
          category,
          destination,
          reason,
          exitAt: exitDate,
          expectedReturnAt: expectedDate,
          status: "SEDANG_DI_LUAR",
          lateMinutes: 0,
          punishmentStatus: "TIDAK_ADA",
          approvedById: actor?.id ?? null,
        })),
      });

      await tx.student.updateMany({
        where: { id: { in: studentIds } },
        data: { currentStatus: "IZIN_KELUAR" },
      });
    });

    return NextResponse.json({
      ok: true,
      createdCount: studentIds.length,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/permissions] POST error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan perizinan ke database." },
      { status: 500 }
    );
  }
}
