import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ACTIVE_SURVEY_SLOT_STATUSES,
  findConflictingSlots,
} from '@/lib/survey-slots';
import {
  isValidYmdDate,
  SURVEY_TIME_SLOTS,
  ymdToUtcMidnight,
} from '@/lib/validators';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const propertyId = sp.get('propertyId')?.trim() ?? '';
  const dateYmd = sp.get('date')?.trim() ?? '';

  if (!propertyId || !isValidYmdDate(dateYmd)) {
    return NextResponse.json(
      { error: 'Parameter propertyId dan date (YYYY-MM-DD) wajib valid.' },
      { status: 400 },
    );
  }

  try {
    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, agentId: true },
    });

    if (!property) {
      return NextResponse.json(
        { error: 'Unit properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    const surveyDate = ymdToUtcMidnight(dateYmd);
    const existingSurveys = await prisma.survey.findMany({
      where: {
        surveyDate,
        status: { in: [...ACTIVE_SURVEY_SLOT_STATUSES] },
        OR: [
          { propertyId: property.id },
          ...(property.agentId ? [{ agentId: property.agentId }] : []),
        ],
      },
      select: {
        propertyId: true,
        agentId: true,
        surveyTime: true,
        status: true,
      },
    });

    const bookedSlots = findConflictingSlots(
      existingSurveys,
      property.id,
      property.agentId,
    );
    const availableSlots = SURVEY_TIME_SLOTS.filter(
      (slot) => !bookedSlots.includes(slot),
    );

    return NextResponse.json(
      {
        data: {
          propertyId: property.id,
          date: dateYmd,
          bookedSlots,
          availableSlots,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memeriksa ketersediaan slot survei.' },
      { status: 500 },
    );
  }
}
