import { NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { join } from 'path';

export async function GET() {
  try {
    const filePath = join(process.cwd(), 'public', 'data', 'stocks.json');
    const raw = readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    return NextResponse.json({ success: true, ...data });
  } catch (error) {
    console.error('Failed to read stocks.json:', error);
    return NextResponse.json(
      { success: false, error: '尚無資料，請先執行 scripts/fetch_stocks.py' },
      { status: 500 }
    );
  }
}
