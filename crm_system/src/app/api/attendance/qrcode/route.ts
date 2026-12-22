import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { db } from "@/lib/db";            // adjust to your paths
import { getAuthUser } from "@/lib/auth";
import { ActivityRow } from "@/types/activity";

export async function POST(request: NextRequest) {
  try {
    const authUser = getAuthUser(request);
    if (!authUser) {
      return NextResponse.json({ success: false, message: "未登錄，請先登錄" }, { status: 401 });
    }
    // adjust to your role names
    if (!["admin", "trainer"].includes(authUser.role)) {
      return NextResponse.json({ success: false, message: "沒有權限" }, { status: 403 });
    }

    const { activityId } = await request.json();
    if (!activityId) {
      return NextResponse.json({ success: false, message: "請選擇活動" }, { status: 400 });
    }

    // adjust the table name
    const [rows] = await db.query<ActivityRow[]>(
      `SELECT id, activityName, location, trainerId, trainerName, startTime, endTime, duration 
      FROM activities WHERE id = ? LIMIT 1`,
      [activityId]
    );
    if (!rows[0]) {
      return NextResponse.json({ success: false, message: "找不到選擇的活動" }, { status: 404 });
    }
    const now = Math.floor(Date.now() / 1000);
    const end = Math.floor(new Date(rows[0].endTime).getTime() / 1000);

    if (Number.isNaN(end)) {
    throw new Error(`Invalid endTime: ${rows[0].endTime}`);
    }

    const exp = end > now ? end : now + 60 * 60; // fallback: 1 hour

    const a = rows[0];

    const token = jwt.sign(
      {
        type: "attendance_checkin",
        activityId,
        activityName: a.activityName,
        location: a.location,
        trainerId: a.trainerId,
        trainerName: a.trainerName,
        startTime: a.startTime,
        endTime: a.endTime,
        duration: a.duration,
        price: 1,        // shown to the member, and charged from here
        generatedBy: authUser.username,
        exp,
      },
      process.env.QR_SECRET!
    );
    const qrContent = `${process.env.APP_URL}/attendance/scan?t=${token}`;
    const qrCodeDataUrl = await QRCode.toDataURL(qrContent, { width: 300, margin: 2 });

    return NextResponse.json({ success: true, data: { qrContent, qrCodeDataUrl } });
  } catch (error) {
    console.error("生成二維碼失敗:", error);
    return NextResponse.json({ success: false, message: "生成二維碼失敗" }, { status: 500 });
  }
}