import { NextRequest, NextResponse } from 'next/server';
import { AttendanceRow } from '@/types/attendance';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const name = searchParams.get('name');
    const contact = searchParams.get('contact');

    if (!name || !contact) {
      return NextResponse.json({
        success: false,
        message: '请提供會員名和联系方式'
      }, { status: 400 });
    }

    const whereClauses : string = "name = ? AND contactInfo = ?"
    const sql : string = `
      SELECT * 
      FROM attendance
      WHERE ${whereClauses}
      ORDER BY createdAt DESC
    `;

    const attendanceRecords = await db.query<AttendanceRow[]>(sql, [name.trim(), contact]);

    return NextResponse.json({
      success: true,
      data: attendanceRecords,
      message: `找到 ${attendanceRecords.length} 條出席紀錄`
    });

  } catch (error: unknown) {
    return NextResponse.json({
      success: false,
      message: '获取出席记录失败',
      error: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : 'Unknown error') : undefined
    }, { status: 500 });
  }
} 