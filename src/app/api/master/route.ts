import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ViolationSeverity } from "@/lib/types";

type MasterEntity =
  | "class"
  | "room"
  | "punishment"
  | "violationType"
  | "location"
  | "facility"
  | "settings";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      entity?: MasterEntity;
      id?: string;
      name?: string;
      dormitory?: string;
      room?: string;
      title?: string;
      description?: string;
      isDefault?: boolean;
      severity?: ViolationSeverity;
      points?: number;
      defaultSanction?: string;
      recommendParentCall?: boolean;
      isActive?: boolean;
      sp1Points?: number;
      sp2Points?: number;
      sp3Points?: number;
      renameStudents?: boolean;
    };

    if (!body.entity) {
      return NextResponse.json(
        { error: "Tipe master data tidak valid." },
        { status: 400 }
      );
    }

    switch (body.entity) {
      case "class": {
        const name = body.name?.trim() ?? "";
        if (!name) {
          return NextResponse.json(
            { error: "Nama kelas wajib diisi." },
            { status: 400 }
          );
        }
        await prisma.$transaction(async (tx) => {
          if (body.id) {
            const prev = await tx.masterClass.findUnique({
              where: { id: body.id },
              select: { name: true },
            });
            await tx.masterClass.update({
              where: { id: body.id },
              data: {
                name,
                ...(typeof body.isActive === "boolean"
                  ? { isActive: body.isActive }
                  : {}),
              },
            });
            if (body.renameStudents && prev && prev.name !== name) {
              await tx.student.updateMany({
                where: { className: prev.name },
                data: { className: name },
              });
            }
          } else {
            await tx.masterClass.upsert({
              where: { name },
              update: { isActive: true },
              create: { name, isActive: body.isActive ?? true },
            });
          }
        });
        break;
      }

      case "room": {
        const dormitory = body.dormitory?.trim() ?? "";
        const room = body.room?.trim() ?? "";
        if (!dormitory || !room) {
          return NextResponse.json(
            { error: "Nama asrama dan kamar wajib diisi." },
            { status: 400 }
          );
        }
        await prisma.$transaction(async (tx) => {
          if (body.id) {
            const prev = await tx.masterRoom.findUnique({
              where: { id: body.id },
              select: { dormitory: true, room: true },
            });
            await tx.masterRoom.update({
              where: { id: body.id },
              data: {
                dormitory,
                room,
                ...(typeof body.isActive === "boolean"
                  ? { isActive: body.isActive }
                  : {}),
              },
            });
            if (
              body.renameStudents &&
              prev &&
              (prev.dormitory !== dormitory || prev.room !== room)
            ) {
              await tx.student.updateMany({
                where: { dormitory: prev.dormitory, room: prev.room },
                data: { dormitory, room },
              });
              await tx.advisorRoomAssignment.updateMany({
                where: { dormitory: prev.dormitory, room: prev.room },
                data: { dormitory, room },
              });
            }
          } else {
            await tx.masterRoom.upsert({
              where: { dormitory_room: { dormitory, room } },
              update: { isActive: true },
              create: { dormitory, room, isActive: body.isActive ?? true },
            });
          }
        });
        break;
      }

      case "punishment": {
        const title = body.title?.trim() ?? "";
        if (!title) {
          return NextResponse.json(
            { error: "Nama hukuman / tindak lanjut wajib diisi." },
            { status: 400 }
          );
        }
        await prisma.$transaction(async (tx) => {
          if (body.isDefault) {
            await tx.punishmentTemplate.updateMany({
              data: { isDefault: false },
            });
          }
          if (body.id) {
            await tx.punishmentTemplate.update({
              where: { id: body.id },
              data: {
                title,
                description: body.description?.trim() || null,
                isDefault: Boolean(body.isDefault),
                ...(typeof body.isActive === "boolean"
                  ? { isActive: body.isActive }
                  : {}),
              },
            });
          } else {
            await tx.punishmentTemplate.create({
              data: {
                title,
                description: body.description?.trim() || null,
                isDefault: Boolean(body.isDefault),
                isActive: body.isActive ?? true,
              },
            });
          }
        });
        break;
      }

      case "violationType": {
        const title = body.title?.trim() ?? "";
        if (!title) {
          return NextResponse.json(
            { error: "Nama jenis pelanggaran wajib diisi." },
            { status: 400 }
          );
        }
        const points = Math.max(1, Math.min(200, Number(body.points) || 10));
        if (body.id) {
          await prisma.violationType.update({
            where: { id: body.id },
            data: {
              title,
              severity: body.severity ?? "RINGAN",
              points,
              defaultSanction: body.defaultSanction?.trim() || null,
              recommendParentCall: Boolean(body.recommendParentCall),
              ...(typeof body.isActive === "boolean"
                ? { isActive: body.isActive }
                : {}),
            },
          });
        } else {
          await prisma.violationType.create({
            data: {
              title,
              severity: body.severity ?? "RINGAN",
              points,
              defaultSanction: body.defaultSanction?.trim() || null,
              recommendParentCall: Boolean(body.recommendParentCall),
              isActive: body.isActive ?? true,
            },
          });
        }
        break;
      }

      case "location": {
        const name = body.name?.trim() ?? "";
        if (!name) {
          return NextResponse.json(
            { error: "Nama lokasi wajib diisi." },
            { status: 400 }
          );
        }
        if (body.id) {
          await prisma.violationLocation.update({
            where: { id: body.id },
            data: {
              name,
              ...(typeof body.isActive === "boolean"
                ? { isActive: body.isActive }
                : {}),
            },
          });
        } else {
          await prisma.violationLocation.upsert({
            where: { name },
            update: { isActive: true },
            create: { name, isActive: body.isActive ?? true },
          });
        }
        break;
      }

      case "facility": {
        const name = body.name?.trim() ?? "";
        if (!name) {
          return NextResponse.json(
            { error: "Nama fasilitas kesehatan wajib diisi." },
            { status: 400 }
          );
        }
        if (body.id) {
          await prisma.healthFacility.update({
            where: { id: body.id },
            data: {
              name,
              ...(typeof body.isActive === "boolean"
                ? { isActive: body.isActive }
                : {}),
            },
          });
        } else {
          await prisma.healthFacility.upsert({
            where: { name },
            update: { isActive: true },
            create: { name, isActive: body.isActive ?? true },
          });
        }
        break;
      }

      case "settings": {
        const sp1 = Math.max(1, Number(body.sp1Points) || 20);
        const sp2 = Math.max(sp1 + 1, Number(body.sp2Points) || 35);
        const sp3 = Math.max(sp2 + 1, Number(body.sp3Points) || 50);
        await prisma.securitySetting.upsert({
          where: { id: "default" },
          update: { sp1Points: sp1, sp2Points: sp2, sp3Points: sp3 },
          create: {
            id: "default",
            sp1Points: sp1,
            sp2Points: sp2,
            sp3Points: sp3,
          },
        });
        break;
      }
    }

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/master] POST error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan master data (mungkin data duplikat)." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      entity?: Exclude<MasterEntity, "settings">;
      id?: string;
      isActive?: boolean;
    };

    if (!body.entity || !body.id || typeof body.isActive !== "boolean") {
      return NextResponse.json(
        { error: "Parameter status master data belum lengkap." },
        { status: 400 }
      );
    }

    switch (body.entity) {
      case "class":
        await prisma.masterClass.update({
          where: { id: body.id },
          data: { isActive: body.isActive },
        });
        break;
      case "room":
        await prisma.masterRoom.update({
          where: { id: body.id },
          data: { isActive: body.isActive },
        });
        break;
      case "punishment":
        await prisma.punishmentTemplate.update({
          where: { id: body.id },
          data: { isActive: body.isActive },
        });
        break;
      case "violationType":
        await prisma.violationType.update({
          where: { id: body.id },
          data: { isActive: body.isActive },
        });
        break;
      case "location":
        await prisma.violationLocation.update({
          where: { id: body.id },
          data: { isActive: body.isActive },
        });
        break;
      case "facility":
        await prisma.healthFacility.update({
          where: { id: body.id },
          data: { isActive: body.isActive },
        });
        break;
    }

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/master] PATCH error:", err);
    return NextResponse.json(
      { error: "Gagal mengubah status master data." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as {
      entity?: Exclude<MasterEntity, "settings">;
      id?: string;
    };

    if (!body.entity || !body.id) {
      return NextResponse.json(
        { error: "ID dan tipe master data wajib diisi." },
        { status: 400 }
      );
    }

    switch (body.entity) {
      case "class":
        await prisma.masterClass.delete({ where: { id: body.id } });
        break;
      case "room":
        await prisma.masterRoom.delete({ where: { id: body.id } });
        break;
      case "punishment":
        await prisma.punishmentTemplate.delete({ where: { id: body.id } });
        break;
      case "violationType":
        await prisma.violationType.delete({ where: { id: body.id } });
        break;
      case "location":
        await prisma.violationLocation.delete({ where: { id: body.id } });
        break;
      case "facility":
        await prisma.healthFacility.delete({ where: { id: body.id } });
        break;
    }

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/master] DELETE error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus master data." },
      { status: 500 }
    );
  }
}
