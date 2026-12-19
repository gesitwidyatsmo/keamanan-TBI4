import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { REFERENCE_NOW_ISO } from "@/lib/constants";
import { computeLateMinutes, formatDurationMinutes } from "@/lib/format";
import type { PunishmentStatus } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      actorUserId?: string;
      permissionIds?: string[];
      punishmentDecision?: string;
      punishmentStatus?: Exclude<PunishmentStatus, "TIDAK_ADA">;
      alsoConfirmArrival?: boolean;
    };

    const permissionIds = Array.from(new Set(body.permissionIds ?? [])).filter(
      Boolean
    );
    const punishmentDecision = body.punishmentDecision?.trim() ?? "";
    const punishmentStatus = body.punishmentStatus ?? "BELUM_DIJALANKAN";

    if (permissionIds.length === 0 || !punishmentDecision) {
      return NextResponse.json(
        { error: "Pilih minimal 1 data dan isi keputusan hukuman." },
        { status: 400 }
      );
    }

    const actor = body.actorUserId
      ? await prisma.user.findUnique({
          where: { id: body.actorUserId },
          select: { id: true },
        })
      : null;

    const actualReturnIso = REFERENCE_NOW_ISO;
    const claimMarkerDate = new Date(
      new Date(actualReturnIso).getTime() + (Date.now() % 999)
    );

    const result = await prisma.$transaction(async (tx) => {
      let checkedInCount = 0;

      if (body.alsoConfirmArrival) {
        const activeRows = await tx.permission.findMany({
          where: { id: { in: permissionIds }, status: "SEDANG_DI_LUAR" },
        });

        const byLateMinutes = new Map<number, string[]>();
        const onTimeIds: string[] = [];

        for (const row of activeRows) {
          const mins = computeLateMinutes(
            row.expectedReturnAt.toISOString(),
            actualReturnIso
          );
          if (mins > 0) {
            const list = byLateMinutes.get(mins) ?? [];
            list.push(row.id);
            byLateMinutes.set(mins, list);
          } else {
            onTimeIds.push(row.id);
          }
        }

        if (onTimeIds.length > 0) {
          await tx.permission.updateMany({
            where: { id: { in: onTimeIds }, status: "SEDANG_DI_LUAR" },
            data: {
              status: "KEMBALI_TEPAT_WAKTU",
              actualReturnAt: claimMarkerDate,
              lateMinutes: 0,
              checkedInById: actor?.id ?? null,
              punishmentDecision,
              punishmentStatus,
            },
          });
        }

        for (const [mins, ids] of byLateMinutes.entries()) {
          await tx.permission.updateMany({
            where: { id: { in: ids }, status: "SEDANG_DI_LUAR" },
            data: {
              status: "KEMBALI_TERLAMBAT",
              actualReturnAt: claimMarkerDate,
              lateMinutes: mins,
              checkedInById: actor?.id ?? null,
              punishmentDecision,
              punishmentStatus,
            },
          });
        }

        const claimed = await tx.permission.findMany({
          where: {
            id: { in: permissionIds },
            actualReturnAt: claimMarkerDate,
          },
        });
        checkedInCount = claimed.length;

        const claimedStudentIds = Array.from(
          new Set(claimed.map((p) => p.studentId))
        );
        if (claimedStudentIds.length > 0) {
          await tx.student.updateMany({
            where: { id: { in: claimedStudentIds } },
            data: { currentStatus: "DI_PONDOK" },
          });
        }

        const claimedLate = claimed.filter(
          (p) => p.status === "KEMBALI_TERLAMBAT"
        );
        const claimedLateStudentIds = Array.from(
          new Set(claimedLate.map((p) => p.studentId))
        );

        if (claimedLateStudentIds.length > 0) {
          await tx.student.updateMany({
            where: { id: { in: claimedLateStudentIds } },
            data: { totalPoints: { increment: 15 } },
          });

          await tx.violation.createMany({
            data: claimedLate.map((p) => ({
              studentId: p.studentId,
              title: `Terlambat kembali dari izin (${formatDurationMinutes(
                p.lateMinutes
              )})`,
              severity: p.lateMinutes >= 120 ? "SEDANG" : "RINGAN",
              points: 15,
              occurredAt: claimMarkerDate,
              location: "Pos Gerbang Utama",
              description: `Izin tujuan ${p.destination}. Ditetapkan lewat hukuman masal.`,
              sanction: punishmentDecision,
              sanctionStatus: punishmentStatus,
              recordedById: actor?.id ?? null,
            })),
          });
        }
      }

      // Apply punishment decision & status across all selected permissions
      const updated = await tx.permission.updateMany({
        where: { id: { in: permissionIds } },
        data: {
          punishmentDecision,
          punishmentStatus,
        },
      });

      return {
        updatedCount: updated.count,
        checkedInCount,
      };
    });

    return NextResponse.json({
      ok: true,
      ...result,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/permissions/punish] POST error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan hukuman ke database." },
      { status: 500 }
    );
  }
}
