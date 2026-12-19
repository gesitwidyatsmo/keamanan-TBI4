import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { PunishmentStatus, ViolationSeverity } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      actorUserId?: string;
      studentId?: string;
      title?: string;
      severity?: ViolationSeverity;
      points?: number;
      occurredAt?: string;
      location?: string;
      description?: string;
      sanction?: string;
      photoUrl?: string | null;
      photoPublicId?: string | null;
    };

    if (!body.studentId || !body.title?.trim() || !body.sanction?.trim()) {
      return NextResponse.json(
        { error: "Data pelanggaran belum lengkap." },
        { status: 400 }
      );
    }

    const points = Math.max(1, Math.min(100, Number(body.points) || 10));
    const actor = body.actorUserId
      ? await prisma.user.findUnique({
          where: { id: body.actorUserId },
          select: { id: true },
        })
      : null;

    await prisma.$transaction(async (tx) => {
      await tx.violation.create({
        data: {
          studentId: body.studentId!,
          title: body.title!.trim(),
          severity: body.severity ?? "RINGAN",
          points,
          occurredAt: body.occurredAt ? new Date(body.occurredAt) : new Date(),
          location: body.location?.trim() || "Area Pondok",
          description: body.description?.trim() || body.title!.trim(),
          sanction: body.sanction!.trim(),
          sanctionStatus: "BELUM_DIJALANKAN",
          photoUrl: body.photoUrl ?? null,
          photoPublicId: body.photoPublicId ?? null,
          recordedById: actor?.id ?? null,
        },
      });

      await tx.student.update({
        where: { id: body.studentId! },
        data: { totalPoints: { increment: points } },
      });
    });

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/violations] POST error:", err);
    return NextResponse.json(
      { error: "Gagal mencatat pelanggaran ke database." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      ids?: string[];
      sanctionStatus?: Exclude<PunishmentStatus, "TIDAK_ADA">;
    };

    const ids = Array.from(new Set(body.ids ?? [])).filter(Boolean);
    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data pelanggaran yang dipilih." },
        { status: 400 }
      );
    }

    if (body.sanctionStatus) {
      const updated = await prisma.violation.updateMany({
        where: { id: { in: ids } },
        data: { sanctionStatus: body.sanctionStatus },
      });
      return NextResponse.json({
        ok: true,
        updatedCount: updated.count,
        syncedAt: new Date().toISOString(),
      });
    }

    // Single toggle mode
    const existing = await prisma.violation.findUnique({
      where: { id: ids[0] },
      select: { id: true, sanctionStatus: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Data pelanggaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const nextStatus =
      existing.sanctionStatus === "SELESAI" ? "BELUM_DIJALANKAN" : "SELESAI";
    await prisma.violation.update({
      where: { id: existing.id },
      data: { sanctionStatus: nextStatus },
    });

    return NextResponse.json({
      ok: true,
      updatedCount: 1,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/violations] PATCH error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui status pelanggaran." },
      { status: 500 }
    );
  }
}
