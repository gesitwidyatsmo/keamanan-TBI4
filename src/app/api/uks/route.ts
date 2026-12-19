import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { REFERENCE_NOW_ISO } from "@/lib/constants";
import type { UksStatus } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      actorUserId?: string;
      studentId?: string;
      enteredAt?: string;
      exitedAt?: string | null;
      illnessNote?: string;
      status?: UksStatus;
      notes?: string;
    };

    if (!body.studentId || !body.illnessNote?.trim()) {
      return NextResponse.json(
        { error: "Data kunjungan UKS belum lengkap." },
        { status: 400 }
      );
    }

    const actor = body.actorUserId
      ? await prisma.user.findUnique({
          where: { id: body.actorUserId },
          select: { id: true },
        })
      : null;

    await prisma.uksVisit.create({
      data: {
        studentId: body.studentId,
        enteredAt: body.enteredAt ? new Date(body.enteredAt) : new Date(),
        exitedAt: body.exitedAt ? new Date(body.exitedAt) : null,
        illnessNote: body.illnessNote.trim(),
        status: body.status ?? "SEDANG_SAKIT",
        notes: body.notes?.trim() || null,
        recordedById: actor?.id ?? null,
      },
    });

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/uks] POST error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan data UKS ke database." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      ids?: string[];
      status?: UksStatus;
      exitedAt?: string | null;
    };

    const ids = Array.from(new Set(body.ids ?? [])).filter(Boolean);
    if (ids.length === 0 || !body.status) {
      return NextResponse.json(
        { error: "Pilih data UKS dan status yang valid." },
        { status: 400 }
      );
    }

    const exitDate =
      body.status === "SEMBUH"
        ? new Date(body.exitedAt ?? REFERENCE_NOW_ISO)
        : undefined;

    const updated = await prisma.uksVisit.updateMany({
      where: { id: { in: ids } },
      data: {
        status: body.status,
        ...(exitDate ? { exitedAt: exitDate } : {}),
      },
    });

    return NextResponse.json({
      ok: true,
      updatedCount: updated.count,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/uks] PATCH error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui status UKS." },
      { status: 500 }
    );
  }
}
