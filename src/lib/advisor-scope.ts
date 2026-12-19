import type { AdvisorRoom, AppUser, Student } from "@/lib/types";

/**
 * Normalize and deduplicate a list of dormitory + room pairs.
 */
export function normalizeAdvisorRooms(
  rooms: Array<Partial<AdvisorRoom> | null | undefined> | undefined
): AdvisorRoom[] {
  if (!rooms || rooms.length === 0) return [];
  const seen = new Set<string>();
  const result: AdvisorRoom[] = [];

  for (const item of rooms) {
    const dormitory = item?.dormitory?.trim() ?? "";
    const room = item?.room?.trim() ?? "";
    if (!dormitory || !room) continue;
    const key = `${dormitory.toLowerCase()}::${room.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ dormitory, room });
  }

  return result.sort((a, b) => {
    const dormCmp = a.dormitory.localeCompare(b.dormitory);
    if (dormCmp !== 0) return dormCmp;
    return a.room.localeCompare(b.room);
  });
}

/**
 * Returns true when a user acts purely as a Pembina Kamar (without Admin,
 * Keamanan, or Kesehatan roles that require pondok-wide visibility).
 */
export function isAdvisorOnlyUser(
  user: Pick<AppUser, "roles"> | null | undefined
): boolean {
  if (!user) return false;
  return (
    user.roles.includes("PEMBINA") &&
    !user.roles.includes("ADMIN") &&
    !user.roles.includes("KEAMANAN") &&
    !user.roles.includes("KESEHATAN")
  );
}

/**
 * Check whether a student belongs to any of the given assigned rooms.
 */
export function isStudentInRooms(
  student: Pick<Student, "dormitory" | "room">,
  rooms: AdvisorRoom[]
): boolean {
  if (rooms.length === 0) return false;
  const studentDorm = student.dormitory.trim().toLowerCase();
  const studentRoom = student.room.trim().toLowerCase();
  return rooms.some(
    (r) =>
      r.dormitory.trim().toLowerCase() === studentDorm &&
      r.room.trim().toLowerCase() === studentRoom
  );
}

/**
 * Filter students down to only those belonging to the assigned rooms.
 */
export function filterStudentsByRooms(
  students: Student[],
  rooms: AdvisorRoom[]
): Student[] {
  if (rooms.length === 0) return [];
  const allowedKeys = new Set(
    rooms.map(
      (r) => `${r.dormitory.trim().toLowerCase()}::${r.room.trim().toLowerCase()}`
    )
  );
  return students.filter((s) =>
    allowedKeys.has(
      `${s.dormitory.trim().toLowerCase()}::${s.room.trim().toLowerCase()}`
    )
  );
}

/**
 * Format an AdvisorRoom for compact display.
 */
export function formatAdvisorRoomLabel(room: AdvisorRoom): string {
  return `${room.dormitory} • ${room.room}`;
}
