import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { v4 as uuid } from "uuid";
import { db } from "@/lib/db";          // adjust to your paths
import { getAuthUser } from "@/lib/auth";
import { AccountDetailRow } from "@/types/auth";
import { ActivityRow } from "@/types/activity";
import { AttendanceRow } from "@/types/attendance";

const reply = (message: string, status: number) =>
  NextResponse.json({ success: status < 300, message }, { status });

export async function POST(request: NextRequest) {
  const authUser = getAuthUser(request);
  if (!authUser) return reply("未登錄，請先登錄", 401);
  if (!["member", "regular-member", "premium-member"].includes(authUser.role)) {
    return reply("只有會員可以使用此功能", 403);
  }

  let activityId: string;
  try {
    const { token } = await request.json();
    const payload = jwt.verify(token, process.env.QR_SECRET!) as jwt.JwtPayload;
    if (payload.type !== "attendance_checkin") throw new Error("wrong type");
    activityId = payload.activityId;
  } catch {
    return reply("二維碼無效或已過期", 400);
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    // FOR UPDATE: a double tap waits here, then fails the duplicate check
    const [members] = await conn.query<AccountDetailRow[]>(
      `SELECT id, memberName, phone, isActive, initialTickets, addedTickets, usedTickets, quota
       FROM account_management WHERE id = ? FOR UPDATE`,
      [authUser.userId]
    );
    const [activities] = await conn.query<ActivityRow[]>(
      "SELECT activityName, location, participants FROM activities WHERE id = ? FOR UPDATE",
      [activityId]
    );
    const member = members[0];
    const activity = activities[0];

    const fail = async (message: string, status = 400) => {
      await conn!.rollback();
      return reply(message, status);
    };
    if (!member || !member.isActive) return await fail("會員户口不存在或已被停用", 403);
    if (!activity) return await fail("找不到活動", 404);

    const [duplicates] = await conn.query<AttendanceRow[]>(
      `SELECT id FROM attendance
       WHERE (activityId = ? OR (activityId IS NULL AND activity = ? AND location = ?))
         AND name = ? AND contactInfo = ?
       LIMIT 1`,
      [activityId, activity.activityName, activity.location, member.memberName, member.phone]
    );
    if (duplicates.length) return await fail("你已簽到");
    if (!member.quota || member.quota <= 0) return await fail("配额不足，不能参加活動");

    const used = (member.usedTickets || 0) + 1;
    const quota = Math.max(0, (member.initialTickets || 0) + (member.addedTickets || 0) - used);

    await conn.query(
      "UPDATE account_management SET quota = ?, usedTickets = ? WHERE id = ?",
      [quota, used, member.id]
    );
    await conn.query(
      `INSERT INTO attendance
         (id, name, contactInfo, location, activity, activityId, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [uuid(), member.memberName, member.phone, activity.location, activity.activityName, activityId]
    );

    const current: string[] =
      typeof activity.participants === "string"
        ? JSON.parse(activity.participants)
        : activity.participants ?? [];
    await conn.query("UPDATE activities SET participants = ? WHERE id = ?", [
      JSON.stringify([...new Set([...current, member.memberName])]),
      activityId,
    ]);

    await conn.commit();
    return reply(`簽到成功：${activity.activityName}，剩餘配额 ${quota}`, 201);
  } catch (error) {
    await conn?.rollback();
    console.error("掃碼簽到失敗:", error);
    return reply("簽到失敗，請重試", 500);
  } finally {
    conn?.release();
  }
}