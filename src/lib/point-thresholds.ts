import type {
  SecuritySettings,
  ViolationRecord,
  ViolationTypeItem,
} from "@/lib/types";

export type SpLevel = "AMAN" | "SP1" | "SP2" | "SP3";

export interface StudentPointEvaluation {
  level: SpLevel;
  label: string;
  shortLabel: string;
  recommendParentCall: boolean;
  reasonText: string;
}

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  sp1Points: 20,
  sp2Points: 35,
  sp3Points: 50,
};

/**
 * Evaluate SP 1 / SP 2 / SP 3 and parent-call recommendation for a student
 * based on total violation points and any violation type flagged to trigger
 * immediate parent notification.
 */
export function evaluateStudentPointStatus(
  totalPoints: number,
  studentViolations: ViolationRecord[],
  violationTypes: ViolationTypeItem[],
  settings: SecuritySettings = DEFAULT_SECURITY_SETTINGS
): StudentPointEvaluation {
  const parentCallTitles = new Set(
    violationTypes
      .filter((vt) => vt.recommendParentCall)
      .map((vt) => vt.title.trim().toLowerCase())
  );

  const hasDirectParentCallViolation = studentViolations.some((v) =>
    parentCallTitles.has(v.title.trim().toLowerCase())
  );

  if (totalPoints >= settings.sp3Points) {
    return {
      level: "SP3",
      label: "SP 3 • Panggil Orang Tua",
      shortLabel: "SP 3 / Panggil Ortu",
      recommendParentCall: true,
      reasonText: `Total poin (${totalPoints}) telah mencapai batas SP 3 (${settings.sp3Points} poin). Direkomendasikan pemanggilan orang tua/wali.`,
    };
  }

  if (hasDirectParentCallViolation) {
    const level: SpLevel =
      totalPoints >= settings.sp2Points
        ? "SP2"
        : totalPoints >= settings.sp1Points
          ? "SP1"
          : "AMAN";
    return {
      level: level === "AMAN" ? "SP3" : level,
      label:
        level === "SP2"
          ? "SP 2 • Rekomendasi Panggil Ortu"
          : level === "SP1"
            ? "SP 1 • Rekomendasi Panggil Ortu"
            : "Rekomendasi Panggil Orang Tua",
      shortLabel: "Panggil Ortu",
      recommendParentCall: true,
      reasonText:
        "Terdapat pelanggaran khusus yang mewajibkan rekomendasi pemanggilan orang tua/wali.",
    };
  }

  if (totalPoints >= settings.sp2Points) {
    return {
      level: "SP2",
      label: "SP 2 • Pembinaan Lanjutan",
      shortLabel: "SP 2",
      recommendParentCall: false,
      reasonText: `Total poin (${totalPoints}) telah mencapai batas SP 2 (${settings.sp2Points} poin). Perlu pembinaan lanjutan oleh Pembina & Keamanan.`,
    };
  }

  if (totalPoints >= settings.sp1Points) {
    return {
      level: "SP1",
      label: "SP 1 • Pembinaan Awal",
      shortLabel: "SP 1",
      recommendParentCall: false,
      reasonText: `Total poin (${totalPoints}) telah mencapai batas SP 1 (${settings.sp1Points} poin). Perlu teguran & pembinaan awal.`,
    };
  }

  return {
    level: "AMAN",
    label: "Tertib / Aman",
    shortLabel: "Aman",
    recommendParentCall: false,
    reasonText: "",
  };
}
