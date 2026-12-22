import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildDefaultQrToken,
  normalizeGuardianPhone,
} from "@/lib/student-helpers";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      nis?: string;
      name?: string;
      className?: string;
      dormitory?: string;
      room?: string;
      guardianName?: string;
      guardianPhone?: string;
      qrToken?: string;
      isActive?: boolean;
    };

    const nis = body.nis?.trim() ?? "";
    const name = body.name?.trim() ?? "";
    const className = body.className?.trim() ?? "";
    const dormitory = body.dormitory?.trim() ?? "";
    const room = body.room?.trim() ?? "";
    const guardianName = body.guardianName?.trim() ?? "";
    const guardianPhone = normalizeGuardianPhone(body.guardianPhone ?? "");
    const qrToken = body.qrToken?.trim() || buildDefaultQrToken(nis);

    if (!nis || !name || !className || !dormitory || !room) {
      return NextResponse.json(
        {
          error:
            "NIS, nama santri, kelas, asrama, dan kamar wajib diisi lengkap.",
        },
        { status: 400 }
      );
    }

    const saved = await prisma.$transaction(async (tx) => {
      // Hybrid sync: ensure class and room exist in MasterClass / MasterRoom
      await tx.masterClass.upsert({
        where: { name: className },
        update: { isActive: true },
        create: { name: className, isActive: true },
      });
      await tx.masterRoom.upsert({
        where: { dormitory_room: { dormitory, room } },
        update: { isActive: true },
        create: { dormitory, room, isActive: true },
      });

      if (body.id) {
        return tx.student.update({
          where: { id: body.id },
          data: {
            nis,
            name,
            className,
            dormitory,
            room,
            guardianName: guardianName || "-",
            guardianPhone,
            qrToken,
            ...(typeof body.isActive === "boolean"
              ? { isActive: body.isActive }
              : {}),
          },
        });
      }

      return tx.student.create({
        data: {
          nis,
          name,
          className,
          dormitory,
          room,
          guardianName: guardianName || "-",
          guardianPhone,
          qrToken,
          isActive: body.isActive ?? true,
        },
      });
    });

    return NextResponse.json({
      ok: true,
      student: saved,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/students] POST error:", err);
    return NextResponse.json(
      {
        error:
          "Gagal menyimpan data santri (pastikan NIS dan Token QR belum dipakai santri lain).",
      },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      ids?: string[];
      className?: string;
      dormitory?: string;
      room?: string;
      isActive?: boolean;
    };

    const ids = Array.from(new Set(body.ids ?? [])).filter(Boolean);
    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal 1 santri terlebih dahulu." },
        { status: 400 }
      );
    }

    const className = body.className?.trim();
    const dormitory = body.dormitory?.trim();
    const room = body.room?.trim();

    if (
      !className &&
      !(dormitory && room) &&
      typeof body.isActive !== "boolean"
    ) {
      return NextResponse.json(
        { error: "Tidak ada perubahan yang dikirim." },
        { status: 400 }
      );
    }

    const updatedCount = await prisma.$transaction(async (tx) => {
      if (className) {
        await tx.masterClass.upsert({
          where: { name: className },
          update: { isActive: true },
          create: { name: className, isActive: true },
        });
      }
      if (dormitory && room) {
        await tx.masterRoom.upsert({
          where: { dormitory_room: { dormitory, room } },
          update: { isActive: true },
          create: { dormitory, room, isActive: true },
        });
      }

      const res = await tx.student.updateMany({
        where: { id: { in: ids } },
        data: {
          ...(className ? { className } : {}),
          ...(dormitory && room ? { dormitory, room } : {}),
          ...(typeof body.isActive === "boolean"
            ? { isActive: body.isActive }
            : {}),
        },
      });
      return res.count;
    });

    return NextResponse.json({
      ok: true,
      updatedCount,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/students] PATCH error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data santri secara masal." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      return NextResponse.json(
        { error: "ID santri tidak ditemukan." },
        { status: 400 }
      );
    }

    await prisma.student.delete({ where: { id: body.id } });
    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/students] DELETE error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus data santri." },
      { status: 500 }
    );
  }
}
