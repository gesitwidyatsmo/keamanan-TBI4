import { prisma } from "@/lib/prisma";
import {
  isAdvisorOnlyUser,
  normalizeAdvisorRooms,
} from "@/lib/advisor-scope";
import {
  INITIAL_HEALTH_FACILITIES,
  INITIAL_MASTER_CLASSES,
  INITIAL_MASTER_ROOMS,
  INITIAL_MEDICAL_TREATMENTS,
  INITIAL_PERMISSIONS,
  INITIAL_PUNISHMENT_TEMPLATES,
  INITIAL_SECURITY_SETTINGS,
  INITIAL_STUDENTS,
  INITIAL_UKS_VISITS,
  INITIAL_USERS,
  INITIAL_VIOLATIONS,
  INITIAL_VIOLATION_LOCATIONS,
  INITIAL_VIOLATION_TYPES,
} from "@/lib/mock-data";
import type {
  AdvisorRoom,
  AppRole,
  AppUser,
  HealthFacilityItem,
  MasterClassItem,
  MasterRoomItem,
  MedicalTreatmentRecord,
  PermissionRecord,
  PunishmentStatus,
  PunishmentTemplateItem,
  SecuritySettings,
  Student,
  UksVisitRecord,
  ViolationLocationItem,
  ViolationRecord,
  ViolationTypeItem,
} from "@/lib/types";

let seedInFlight: Promise<void> | null = null;

function resolveSeedUserId(label?: string | null): string | null {
  if (!label) return null;
  const lower = label.toLowerCase();
  if (lower.includes("arifin")) return "usr-1";
  if (lower.includes("salman")) return "usr-2";
  if (lower.includes("hasyim")) return "usr-3";
  if (lower.includes("dedi")) return "usr-4";
  if (lower.includes("mahmud")) return "usr-5";
  return "usr-1";
}

export async function ensureDatabaseSeeded(): Promise<void> {
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    const [userCount, studentCount, advisorRoomCount] = await Promise.all([
      prisma.user.count(),
      prisma.student.count(),
      prisma.advisorRoomAssignment.count(),
    ]);

    if (userCount === 0) {
      await prisma.user.createMany({
        data: INITIAL_USERS.map((u) => ({
          id: u.id,
          name: u.name,
          username: u.username,
          phone: u.phone,
          passwordHash: u.password,
          isActive: u.isActive,
        })),
        skipDuplicates: true,
      });

      const roleRows = INITIAL_USERS.flatMap((u) =>
        u.roles.map((role) => ({
          userId: u.id,
          role,
        }))
      );
      await prisma.userRoleAssignment.createMany({
        data: roleRows,
        skipDuplicates: true,
      });

      const roomRows = INITIAL_USERS.flatMap((u) =>
        u.assignedRooms.map((room) => ({
          userId: u.id,
          dormitory: room.dormitory,
          room: room.room,
        }))
      );
      if (roomRows.length > 0) {
        await prisma.advisorRoomAssignment.createMany({
          data: roomRows,
          skipDuplicates: true,
        });
      }
    } else if (advisorRoomCount === 0) {
      // One-time backfill for existing databases upgrading to Pembina Kamar rooms
      const seedAdvisors = INITIAL_USERS.filter(
        (u) => u.assignedRooms.length > 0
      );
      for (const seedUser of seedAdvisors) {
        const exists = await prisma.user.findUnique({
          where: { id: seedUser.id },
          select: { id: true },
        });
        if (!exists && seedUser.id === "usr-6") {
          const usernameTaken = await prisma.user.findUnique({
            where: { username: seedUser.username },
            select: { id: true },
          });
          if (!usernameTaken) {
            await prisma.user.create({
              data: {
                id: seedUser.id,
                name: seedUser.name,
                username: seedUser.username,
                phone: seedUser.phone,
                passwordHash: seedUser.password,
                isActive: seedUser.isActive,
                roles: {
                  create: seedUser.roles.map((role) => ({ role })),
                },
                advisorRooms: {
                  create: seedUser.assignedRooms.map((room) => ({
                    dormitory: room.dormitory,
                    room: room.room,
                  })),
                },
              },
            });
          }
        } else if (exists) {
          await prisma.advisorRoomAssignment.createMany({
            data: seedUser.assignedRooms.map((room) => ({
              userId: seedUser.id,
              dormitory: room.dormitory,
              room: room.room,
            })),
            skipDuplicates: true,
          });
        }
      }
    }

    if (studentCount === 0) {
      await prisma.student.createMany({
        data: INITIAL_STUDENTS.map((s) => ({
          id: s.id,
          nis: s.nis,
          name: s.name,
          className: s.className,
          dormitory: s.dormitory,
          room: s.room,
          guardianName: s.guardianName,
          guardianPhone: s.guardianPhone,
          qrToken: s.qrToken,
          currentStatus: s.currentStatus,
          totalPoints: s.totalPoints,
        })),
        skipDuplicates: true,
      });

      await prisma.permission.createMany({
        data: INITIAL_PERMISSIONS.map((p) => ({
          id: p.id,
          studentId: p.studentId,
          category: p.category,
          reason: p.reason,
          destination: p.destination,
          exitAt: new Date(p.exitAt),
          expectedReturnAt: new Date(p.expectedReturnAt),
          actualReturnAt: p.actualReturnAt ? new Date(p.actualReturnAt) : null,
          status: p.status,
          lateMinutes: p.lateMinutes,
          punishmentDecision: p.punishmentDecision,
          punishmentStatus: p.punishmentStatus,
          notes: p.notes ?? null,
          approvedById: resolveSeedUserId(p.approvedBy),
          checkedInById: resolveSeedUserId(p.checkedInBy),
        })),
        skipDuplicates: true,
      });

      await prisma.violation.createMany({
        data: INITIAL_VIOLATIONS.map((v) => ({
          id: v.id,
          studentId: v.studentId,
          title: v.title,
          severity: v.severity,
          points: v.points,
          occurredAt: new Date(v.occurredAt),
          location: v.location,
          description: v.description,
          sanction: v.sanction,
          sanctionStatus: v.sanctionStatus,
          photoUrl: v.photoUrl ?? null,
          photoPublicId: v.photoPublicId ?? null,
          recordedById: resolveSeedUserId(v.recordedBy),
        })),
        skipDuplicates: true,
      });

      await prisma.uksVisit.createMany({
        data: INITIAL_UKS_VISITS.map((u) => ({
          id: u.id,
          studentId: u.studentId,
          enteredAt: new Date(u.enteredAt),
          exitedAt: u.exitedAt ? new Date(u.exitedAt) : null,
          illnessNote: u.illnessNote,
          status: u.status,
          notes: u.notes ?? null,
          recordedById: resolveSeedUserId(u.recordedBy),
        })),
        skipDuplicates: true,
      });

      await prisma.medicalTreatment.createMany({
        data: INITIAL_MEDICAL_TREATMENTS.map((m) => ({
          id: m.id,
          studentId: m.studentId,
          treatedAt: new Date(m.treatedAt),
          facility: m.facility,
          complaint: m.complaint,
          treatment: m.treatment,
          companion: m.companion,
          followUp: m.followUp ?? null,
          recordedById: resolveSeedUserId(m.recordedBy),
        })),
        skipDuplicates: true,
      });
    }

    const [
      classCount,
      roomCount,
      punishCount,
      vtypeCount,
      vlocCount,
      facCount,
      settingCount,
    ] = await Promise.all([
      prisma.masterClass.count(),
      prisma.masterRoom.count(),
      prisma.punishmentTemplate.count(),
      prisma.violationType.count(),
      prisma.violationLocation.count(),
      prisma.healthFacility.count(),
      prisma.securitySetting.count(),
    ]);

    if (classCount === 0) {
      await prisma.masterClass.createMany({
        data: INITIAL_MASTER_CLASSES.map((c) => ({
          id: c.id,
          name: c.name,
          isActive: c.isActive,
        })),
        skipDuplicates: true,
      });
    }

    if (roomCount === 0) {
      await prisma.masterRoom.createMany({
        data: INITIAL_MASTER_ROOMS.map((r) => ({
          id: r.id,
          dormitory: r.dormitory,
          room: r.room,
          isActive: r.isActive,
        })),
        skipDuplicates: true,
      });
    }

    if (punishCount === 0) {
      await prisma.punishmentTemplate.createMany({
        data: INITIAL_PUNISHMENT_TEMPLATES.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description ?? null,
          isDefault: p.isDefault,
          isActive: p.isActive,
        })),
        skipDuplicates: true,
      });
    }

    if (vtypeCount === 0) {
      await prisma.violationType.createMany({
        data: INITIAL_VIOLATION_TYPES.map((vt) => ({
          id: vt.id,
          title: vt.title,
          severity: vt.severity,
          points: vt.points,
          defaultSanction: vt.defaultSanction ?? null,
          recommendParentCall: vt.recommendParentCall,
          isActive: vt.isActive,
        })),
        skipDuplicates: true,
      });
    }

    if (vlocCount === 0) {
      await prisma.violationLocation.createMany({
        data: INITIAL_VIOLATION_LOCATIONS.map((vl) => ({
          id: vl.id,
          name: vl.name,
          isActive: vl.isActive,
        })),
        skipDuplicates: true,
      });
    }

    if (facCount === 0) {
      await prisma.healthFacility.createMany({
        data: INITIAL_HEALTH_FACILITIES.map((hf) => ({
          id: hf.id,
          name: hf.name,
          isActive: hf.isActive,
        })),
        skipDuplicates: true,
      });
    }

    if (settingCount === 0) {
      await prisma.securitySetting.create({
        data: {
          id: "default",
          sp1Points: INITIAL_SECURITY_SETTINGS.sp1Points,
          sp2Points: INITIAL_SECURITY_SETTINGS.sp2Points,
          sp3Points: INITIAL_SECURITY_SETTINGS.sp3Points,
        },
      });
    }
  })();

  try {
    await seedInFlight;
  } finally {
    seedInFlight = null;
  }
}

function normalizePermissionStatus(
  status: string
): PermissionRecord["status"] {
  if (
    status === "SEDANG_DI_LUAR" ||
    status === "KEMBALI_TEPAT_WAKTU" ||
    status === "KEMBALI_TERLAMBAT"
  ) {
    return status;
  }
  return "SEDANG_DI_LUAR";
}

function normalizeViolationStatus(
  status: PunishmentStatus
): ViolationRecord["sanctionStatus"] {
  return status === "TIDAK_ADA" ? "BELUM_DIJALANKAN" : status;
}

export function serializeDbUser(u: {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  isActive: boolean;
  roles: { role: AppRole }[];
  advisorRooms: { dormitory: string; room: string }[];
}): AppUser {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    phone: u.phone ?? "",
    password: "",
    roles: u.roles.map((r) => r.role),
    assignedRooms: normalizeAdvisorRooms(u.advisorRooms),
    isActive: u.isActive,
  };
}

export interface SyncSnapshot {
  users: AppUser[];
  students?: Student[];
  permissions?: PermissionRecord[];
  violations?: ViolationRecord[];
  uksVisits?: UksVisitRecord[];
  medicalTreatments?: MedicalTreatmentRecord[];
  masterClasses?: MasterClassItem[];
  masterRooms?: MasterRoomItem[];
  punishmentTemplates?: PunishmentTemplateItem[];
  violationTypes?: ViolationTypeItem[];
  violationLocations?: ViolationLocationItem[];
  healthFacilities?: HealthFacilityItem[];
  securitySettings?: SecuritySettings;
}

export async function fetchSnapshotFromDb(
  viewerUserId?: string | null
): Promise<SyncSnapshot> {
  const dbUsers = await prisma.user.findMany({
    include: { roles: true, advisorRooms: true },
    orderBy: { createdAt: "asc" },
  });
  const users = dbUsers.map(serializeDbUser);

  if (!viewerUserId) {
    return { users };
  }

  const viewer = users.find((u) => u.id === viewerUserId && u.isActive);
  if (!viewer) {
    return { users };
  }

  let dbStudents: Awaited<ReturnType<typeof prisma.student.findMany>> = [];
  let scopedStudentIds: string[] | null = null;

  if (isAdvisorOnlyUser(viewer)) {
    const rooms: AdvisorRoom[] = viewer.assignedRooms;
    if (rooms.length === 0) {
      return {
        users,
        students: [],
        permissions: [],
        violations: [],
        uksVisits: [],
        medicalTreatments: [],
      };
    }

    dbStudents = await prisma.student.findMany({
      where: {
        OR: rooms.map((r) => ({
          dormitory: r.dormitory,
          room: r.room,
        })),
      },
      orderBy: { nis: "asc" },
    });
    scopedStudentIds = dbStudents.map((s) => s.id);
    if (scopedStudentIds.length === 0) {
      return {
        users,
        students: [],
        permissions: [],
        violations: [],
        uksVisits: [],
        medicalTreatments: [],
      };
    }
  } else {
    dbStudents = await prisma.student.findMany({
      orderBy: { nis: "asc" },
    });
  }

  const studentFilter = scopedStudentIds
    ? { studentId: { in: scopedStudentIds } }
    : undefined;

  const [
    dbPermissions,
    dbViolations,
    dbUksVisits,
    dbTreatments,
    dbClasses,
    dbRooms,
    dbPunishments,
    dbViolationTypes,
    dbLocations,
    dbFacilities,
    dbSettings,
  ] = await Promise.all([
    prisma.permission.findMany({
      where: studentFilter,
      include: {
        approvedBy: { select: { name: true } },
        checkedInBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.violation.findMany({
      where: studentFilter,
      include: {
        recordedBy: { select: { name: true } },
      },
      orderBy: { occurredAt: "desc" },
    }),
    prisma.uksVisit.findMany({
      where: studentFilter,
      include: {
        recordedBy: { select: { name: true } },
      },
      orderBy: { enteredAt: "desc" },
    }),
    prisma.medicalTreatment.findMany({
      where: studentFilter,
      include: {
        recordedBy: { select: { name: true } },
      },
      orderBy: { treatedAt: "desc" },
    }),
    prisma.masterClass.findMany({ orderBy: { name: "asc" } }),
    prisma.masterRoom.findMany({
      orderBy: [{ dormitory: "asc" }, { room: "asc" }],
    }),
    prisma.punishmentTemplate.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.violationType.findMany({ orderBy: { title: "asc" } }),
    prisma.violationLocation.findMany({ orderBy: { name: "asc" } }),
    prisma.healthFacility.findMany({ orderBy: { name: "asc" } }),
    prisma.securitySetting.findUnique({ where: { id: "default" } }),
  ]);

  return {
    users,
    students: dbStudents.map((s) => ({
      id: s.id,
      nis: s.nis,
      name: s.name,
      className: s.className,
      dormitory: s.dormitory,
      room: s.room,
      guardianName: s.guardianName,
      guardianPhone: s.guardianPhone,
      qrToken: s.qrToken,
      currentStatus: s.currentStatus,
      totalPoints: s.totalPoints,
      isActive: s.isActive,
    })),
    permissions: dbPermissions.map((p) => ({
      id: p.id,
      studentId: p.studentId,
      category: p.category,
      reason: p.reason,
      destination: p.destination,
      exitAt: p.exitAt.toISOString(),
      expectedReturnAt: p.expectedReturnAt.toISOString(),
      actualReturnAt: p.actualReturnAt ? p.actualReturnAt.toISOString() : null,
      status: normalizePermissionStatus(p.status),
      lateMinutes: p.lateMinutes,
      approvedBy: p.approvedBy?.name ?? "Petugas Keamanan",
      checkedInBy: p.checkedInBy?.name ?? null,
      punishmentDecision: p.punishmentDecision,
      punishmentStatus: p.punishmentStatus,
      notes: p.notes ?? undefined,
    })),
    violations: dbViolations.map((v) => ({
      id: v.id,
      studentId: v.studentId,
      title: v.title,
      severity: v.severity,
      points: v.points,
      occurredAt: v.occurredAt.toISOString(),
      location: v.location,
      description: v.description,
      recordedBy: v.recordedBy?.name ?? "Petugas Keamanan",
      sanction: v.sanction,
      sanctionStatus: normalizeViolationStatus(v.sanctionStatus),
      photoUrl: v.photoUrl,
      photoPublicId: v.photoPublicId,
    })),
    uksVisits: dbUksVisits.map((u) => ({
      id: u.id,
      studentId: u.studentId,
      enteredAt: u.enteredAt.toISOString(),
      exitedAt: u.exitedAt ? u.exitedAt.toISOString() : null,
      illnessNote: u.illnessNote,
      status: u.status,
      notes: u.notes ?? undefined,
      recordedBy: u.recordedBy?.name ?? "Petugas UKS",
    })),
    medicalTreatments: dbTreatments.map((m) => ({
      id: m.id,
      studentId: m.studentId,
      treatedAt: m.treatedAt.toISOString(),
      facility: m.facility,
      complaint: m.complaint,
      treatment: m.treatment,
      companion: m.companion ?? "Petugas UKS",
      followUp: m.followUp ?? undefined,
      recordedBy: m.recordedBy?.name ?? "Petugas UKS",
    })),
    masterClasses: dbClasses.map((c) => ({
      id: c.id,
      name: c.name,
      isActive: c.isActive,
    })),
    masterRooms: dbRooms.map((r) => ({
      id: r.id,
      dormitory: r.dormitory,
      room: r.room,
      isActive: r.isActive,
    })),
    punishmentTemplates: dbPunishments.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description ?? undefined,
      isDefault: p.isDefault,
      isActive: p.isActive,
    })),
    violationTypes: dbViolationTypes.map((vt) => ({
      id: vt.id,
      title: vt.title,
      severity: vt.severity,
      points: vt.points,
      defaultSanction: vt.defaultSanction ?? undefined,
      recommendParentCall: vt.recommendParentCall,
      isActive: vt.isActive,
    })),
    violationLocations: dbLocations.map((vl) => ({
      id: vl.id,
      name: vl.name,
      isActive: vl.isActive,
    })),
    healthFacilities: dbFacilities.map((hf) => ({
      id: hf.id,
      name: hf.name,
      isActive: hf.isActive,
    })),
    securitySettings: dbSettings
      ? {
          sp1Points: dbSettings.sp1Points,
          sp2Points: dbSettings.sp2Points,
          sp3Points: dbSettings.sp3Points,
        }
      : INITIAL_SECURITY_SETTINGS,
  };
}
