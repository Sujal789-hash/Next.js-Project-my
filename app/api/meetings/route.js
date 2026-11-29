import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import {
  getMeetings,
  createMeeting,
  getStartupByUserId,
  getStartupById,
  getInvestorById,
  findUserById,
  createNotification,
} from '@/lib/dataService';

export async function GET(request) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    let filter = {};
    if (user.role === 'startup') {
      filter.founderUserId = user.id;
    } else if (user.role === 'investor') {
      filter.investorUserId = user.id;
    }

    const meetings = await getMeetings(filter);

    // Attach display names so the calendar and request list can show who the
    // meeting is with without leaking any extra user records to the client.
    const enriched = await Promise.all(
      meetings.map(async (meeting) => {
        const [investor, startup, founder] = await Promise.all([
          meeting.investorId ? getInvestorById(meeting.investorId).catch(() => null) : null,
          meeting.startupId ? getStartupById(meeting.startupId).catch(() => null) : null,
          meeting.founderUserId ? findUserById(meeting.founderUserId).catch(() => null) : null,
        ]);
        return {
          ...meeting,
          investorName: investor?.fullName || 'Investor',
          investorOrganization: investor?.organization || '',
          startupName: startup?.startupName || '',
          founderName: founder?.fullName || '',
        };
      })
    );

    return NextResponse.json({ success: true, count: enriched.length, meetings: enriched });
  } catch (error) {
    console.error('Meetings GET error:', error.name || error.message || 'UnknownError');
    return NextResponse.json(
      { success: false, message: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const user = getUserFromRequest(request);
    if (!user || user.role !== 'startup') {
      return NextResponse.json(
        { success: false, message: 'Only startup founders can request pitch meetings' },
        { status: 403 }
      );
    }

    const startup = await getStartupByUserId(user.id);
    if (!startup) {
      return NextResponse.json(
        { success: false, message: 'Please complete your startup profile before booking meetings' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { investorId, date, startTime, duration, agenda, description } = body;

    if (!investorId || !date || !startTime || !agenda) {
      return NextResponse.json(
        { success: false, message: 'Missing required meeting details (investorId, date, startTime, agenda)' },
        { status: 400 }
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
      return NextResponse.json(
        { success: false, message: 'Invalid meeting date or start time' },
        { status: 400 }
      );
    }

    if (!String(agenda).trim() || String(agenda).trim().length < 3) {
      return NextResponse.json(
        { success: false, message: 'Please enter a short meeting agenda' },
        { status: 400 }
      );
    }

    // Server-side guard: client-side `min` attributes can be bypassed.
    const requestedAt = new Date(`${date}T${startTime}:00`);
    if (Number.isNaN(requestedAt.getTime())) {
      return NextResponse.json(
        { success: false, message: 'Invalid meeting date or start time' },
        { status: 400 }
      );
    }
    if (requestedAt.getTime() <= Date.now()) {
      return NextResponse.json(
        { success: false, message: 'Meetings must be scheduled for a future date and time.' },
        { status: 400 }
      );
    }

    const requestedDuration = Number(duration);
    if (![15, 30, 45, 60].includes(requestedDuration)) {
      return NextResponse.json(
        { success: false, message: 'Meeting duration must be 15, 30, 45, or 60 minutes' },
        { status: 400 }
      );
    }

    const [hours, minutes] = startTime.split(':').map(Number);
    const endTotalMinutes = hours * 60 + minutes + requestedDuration;
    const endTime =
      endTotalMinutes >= 24 * 60
        ? '23:59'
        : `${String(Math.floor(endTotalMinutes / 60)).padStart(2, '0')}:${String(endTotalMinutes % 60).padStart(2, '0')}`;

    const investor = await getInvestorById(investorId);
    if (!investor) {
      return NextResponse.json({ success: false, message: 'Selected investor not found' }, { status: 404 });
    }

    const newMeeting = await createMeeting({
      startupId: startup._id,
      founderUserId: user.id,
      investorId: investor._id,
      investorUserId: investor.userId,
      date,
      startTime,
      endTime,
      duration: requestedDuration,
      agenda,
      description: description || '',
      status: 'Pending',
    });

    // Notify Investor
    await createNotification({
      userId: investor.userId,
      title: 'New Pitch Request',
      message: `${startup.startupName} requested a pitch meeting on ${date} at ${startTime}.`,
      type: 'meeting_request',
      link: '/meetings',
    });

    return NextResponse.json({
      success: true,
      message: 'Pitch meeting request submitted successfully',
      meeting: newMeeting,
    });
  } catch (error) {
    if (error.code === 'SLOT_CONFLICT' || error.code === 'INVALID_TIME') {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.code === 'SLOT_CONFLICT' ? 409 : 400 }
      );
    }
    console.error('Meeting create error:', error.name || error.message || 'UnknownError');
    return NextResponse.json(
      { success: false, message: 'Unable to schedule the meeting. Please try again.' },
      { status: 400 }
    );
  }
}

