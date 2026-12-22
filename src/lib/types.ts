export type AppRole = "KEAMANAN" | "KESEHATAN" | "PEMBINA" | "ADMIN";

export interface AdvisorRoom {
  dormitory: string;
  room: string;
}

export interface AppUser {
  id: string;
  name: string;
  username: string;
  phone: string;
  password: string;
  roles: AppRole[];
  assignedRooms: AdvisorRoom[];
  isActive: boolean;
}

export type StudentPresenceStatus = "DI_PONDOK" | "IZIN_KELUAR" | "TERLAMBAT";

export type PermissionCategory = "SAKIT" | "ACARA" | "LAINNYA";

export type PermissionStatus =
  | "SEDANG_DI_LUAR"
  | "KEMBALI_TEPAT_WAKTU"
  | "KEMBALI_TERLAMBAT";

export type PunishmentStatus =
  | "TIDAK_ADA"
  | "BELUM_DIJALANKAN"
  | "SEDANG_BERJALAN"
  | "SELESAI";

export type ViolationSeverity = "RINGAN" | "SEDANG" | "BERAT";

export type UksStatus = "SEDANG_SAKIT" | "SEMBUH" | "DIRUJUK";

export interface Student {
  id: string;
  nis: string;
  name: string;
  className: string;
  dormitory: string;
  room: string;
  guardianName: string;
  guardianPhone: string;
  qrToken: string;
  currentStatus: StudentPresenceStatus;
  totalPoints: number;
  isActive?: boolean;
}

export interface MasterClassItem {
  id: string;
  name: string;
  isActive: boolean;
}

export interface MasterRoomItem {
  id: string;
  dormitory: string;
  room: string;
  isActive: boolean;
}

export interface PunishmentTemplateItem {
  id: string;
  title: string;
  description?: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface ViolationTypeItem {
  id: string;
  title: string;
  severity: ViolationSeverity;
  points: number;
  defaultSanction?: string;
  recommendParentCall: boolean;
  isActive: boolean;
}

export interface ViolationLocationItem {
  id: string;
  name: string;
  isActive: boolean;
}

export interface HealthFacilityItem {
  id: string;
  name: string;
  isActive: boolean;
}

export interface SecuritySettings {
  sp1Points: number;
  sp2Points: number;
  sp3Points: number;
}

export interface PermissionRecord {
  id: string;
  studentId: string;
  category: PermissionCategory;
  reason: string;
  destination: string;
  exitAt: string; // ISO string
  expectedReturnAt: string; // ISO string
  actualReturnAt: string | null;
  status: PermissionStatus;
  lateMinutes: number;
  approvedBy: string;
  checkedInBy: string | null;
  punishmentDecision: string | null;
  punishmentStatus: PunishmentStatus;
  notes?: string;
}

export interface ViolationRecord {
  id: string;
  studentId: string;
  title: string;
  severity: ViolationSeverity;
  points: number;
  occurredAt: string; // ISO string
  location: string;
  description: string;
  recordedBy: string;
  sanction: string;
  sanctionStatus: Exclude<PunishmentStatus, "TIDAK_ADA">;
  photoUrl?: string | null;
  photoPublicId?: string | null;
}

export interface UksVisitRecord {
  id: string;
  studentId: string;
  enteredAt: string; // ISO string
  exitedAt: string | null;
  illnessNote: string;
  status: UksStatus;
  notes?: string;
  recordedBy: string;
}

export interface MedicalTreatmentRecord {
  id: string;
  studentId: string;
  treatedAt: string; // ISO string
  facility: string;
  complaint: string;
  treatment: string;
  companion: string;
  followUp?: string;
  recordedBy: string;
}
