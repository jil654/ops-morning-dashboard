import { NextRequest, NextResponse } from 'next/server';
import { processUsageData } from '@/lib/usage';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const serviceFilter = searchParams.get('service');

  const data = processUsageData();

  if (serviceFilter && serviceFilter !== 'all') {
    const filteredRecords = data.records.filter((r) => r.service === serviceFilter);
    return NextResponse.json({
      ...data,
      records: filteredRecords,
    });
  }

  return NextResponse.json(data);
}