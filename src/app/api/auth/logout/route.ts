import { NextResponse } from "next/server";
import { getSessionCookieOptions } from "@/lib/auth-session";

export async function POST(request: Request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    ...getSessionCookieOptions(request),
    value: "",
    maxAge: 0,
  });
  return res;
}
