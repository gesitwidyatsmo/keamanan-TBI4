import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      actorUserId?: string;
      studentId?: string;
      treatedAt?: string;
      facility?: string;
      complaint?: string;
      treatment?: string;
      companion?: string;
      followUp?: string;
    };

    if (
      !body.studentId ||
      !body.complaint?.trim() ||
      !body.treatment?.trim()
    ) {
      return NextResponse.json(
        { error: "Data berobat belum lengkap." },
        { status: 400 }
      );
    }

    const actor = body.actorUserId
      ? await prisma.user.findUnique({
          where: { id: body.actorUserId },
          select: { id: true },
        })
      : null;

    await prisma.medicalTreatment.create({
      data: {
        studentId: body.studentId,
        treatedAt: body.treatedAt ? new Date(body.treatedAt) : new Date(),
        facility: body.facility?.trim() || "Klinik / Puskesmas",
        complaint: body.complaint.trim(),
        treatment: body.treatment.trim(),
        companion: body.companion?.trim() || "Petugas UKS",
        followUp: body.followUp?.trim() || null,
        recordedById: actor?.id ?? null,
      },
    });

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/treatments] POST error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan riwayat berobat ke database." },
      { status: 500 }
    );
  }
}
