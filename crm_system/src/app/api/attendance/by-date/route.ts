import { NextRequest, NextResponse } from 'next/server';
import Attendance from '@/models/Attendance';
import { getAuthUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { AccountRow } from '@/types/auth';
import { AttendanceRow } from '@/types/attendance';

// GET - 按日期获取出席记录
export async function GET(request: NextRequest) {
  try {

    // 验证用户身份
    const authUser = getAuthUser(request);
    if (!authUser) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 获取用户详细信息
    const [rows] = await db.query<AccountRow[]>(
      `SELECT 
            username,
            role,
            locations
           FROM account_management WHERE id = ?`,
      [authUser.userId]
    );
    const user = rows[0];
    if (!user) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');
    
    if (!date) {
      return NextResponse.json(
        { error: '請提供日期參數' },
        { status: 400 }
      );
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: '請提供日期參數 (YYYY-MM-DD)' },
        { status: 400 }
      );
    }


    const whereClauses: string[] = [
      "createdAt >= ?",
      "createdAt < DATE_ADD(?, INTERVAL 1 DAY)"
    ];

    const params: (string | number)[] = [date, date];

    // Role-based filtering
    if (user.role === "admin") {
      whereClauses.push("? = 'admin'");
      params.push(user.role);
    } else if (user.role === "trainer") {
      if (user.locations.length === 0) {
        return NextResponse.json([], { status: 200 });
      }

      const placeholders = user.locations.map(() => "?").join(",");
      whereClauses.push(`location IN (${placeholders})`);
      params.push(...user.locations);
    } else {
      return NextResponse.json(
        { error: "您没有权限查看出席记录" },
        { status: 403 }
      );
    }

    const sql = `
      SELECT *
      FROM attendance
      WHERE ${whereClauses.join(" AND ")}
      ORDER BY createdAt DESC
    `;

    const [attendances] = await db.query<AttendanceRow[]>(sql, params);

    return NextResponse.json(attendances, { status: 200 });
  } catch (error) {
    console.error('按日期获取出席记录失败:', error);
    return NextResponse.json(
      { error: '获取出席记录失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
} 