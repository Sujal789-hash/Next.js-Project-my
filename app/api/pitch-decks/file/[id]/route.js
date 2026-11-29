import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { getUserFromRequest } from '@/lib/auth';
import { findUserById, getPitchDeckFileById, getStartupById } from '@/lib/dataService';

export const runtime = 'nodejs';

function isValidDeckId(id) {
  return mongoose.isValidObjectId(id) || /^pdk_/.test(id);
}

export async function GET(request, { params }) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    // Re-check the account in the database so a stale token or a suspended
    // account cannot keep accessing private pitch material.
    const dbUser = await findUserById(user.id);
    if (!dbUser || dbUser.status === 'suspended') {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    const deckId = String(params.id || '');
    if (!isValidDeckId(deckId)) {
      return NextResponse.json({ success: false, message: 'Invalid pitch deck identifier' }, { status: 400 });
    }

    const deck = await getPitchDeckFileById(deckId);
    if (!deck || !deck.fileData) {
      return NextResponse.json({ success: false, message: 'Pitch deck file not found' }, { status: 404 });
    }

    const startup = deck.startupId ? await getStartupById(deck.startupId) : null;
    const requestUserId = String(dbUser._id || dbUser.id || user.id);
    const isOwner = !!startup && !!startup.userId && String(startup.userId) === requestUserId;
    const isPublicActive = deck.isActive !== false && deck.visibility !== 'private';

    // Business rule: owners and admins may always fetch their own/any deck;
    // investors may fetch public, active decks; other founders and users may not.
    const allowed =
      dbUser.role === 'admin' || isOwner || (dbUser.role === 'investor' && isPublicActive);

    if (!allowed) {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    const bytes = Buffer.isBuffer(deck.fileData)
      ? deck.fileData
      : Buffer.from(deck.fileData, 'base64');
    const fileName = String(deck.fileName || 'pitch-deck.pdf').replace(/[^\w.\- ]/g, '_');

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${fileName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Pitch deck file error:', error.name || error.message || 'UnknownError');
    return NextResponse.json(
      { success: false, message: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}
