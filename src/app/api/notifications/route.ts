import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentSessionUser,
  getPatientDashboardData,
  markUserNotificationsRead,
  updateNotificationPreferences,
} from "@/lib/db";

export async function GET() {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const data = await getPatientDashboardData(user.id);
  return NextResponse.json({ ok: true, notifications: data.notifications });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  if (body?.markAllRead) {
    await markUserNotificationsRead(user.id);
    return NextResponse.json({ ok: true });
  }
  if (body?.preferences) {
    await updateNotificationPreferences(user.id, body.preferences);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: false, error: "No valid action provided" }, { status: 400 });
}
