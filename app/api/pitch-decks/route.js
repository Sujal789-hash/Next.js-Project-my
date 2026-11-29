import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { getUserFromRequest } from '@/lib/auth';
import {
  getPitchDecks,
  getActivePitchDecks,
  addPitchDeck,
  getStartupByUserId,
  findUserById,
} from '@/lib/dataService';

export const runtime = 'nodejs';

// Kept below the Vercel serverless request limit once base64 encoding is
// accounted for. Larger decks should be hosted in dedicated object storage.
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const UPLOAD_OVERHEAD_BYTES = 64 * 1024;

function isPublicActive(deck) {
  return deck.isActive !== false && deck.visibility !== 'private';
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const startupId = searchParams.get('startupId');
    const user = getUserFromRequest(request);

    if (!startupId) {
      // Investors and admins see every public, active deck; founders see their own.
      if (user && (user.role === 'investor' || user.role === 'admin')) {
        const decks = await getActivePitchDecks();
        return NextResponse.json({ success: true, decks });
      }

      if (user) {
        const startup = await getStartupByUserId(user.id);
        if (startup) {
          const decks = await getPitchDecks(startup._id);
          return NextResponse.json({ success: true, decks });
        }
      }

      return NextResponse.json({ success: true, decks: [] });
    }

    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const dbUser = await findUserById(user.id);
    if (!dbUser || dbUser.status === 'suspended') {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    const ownStartup = dbUser.role === 'startup' ? await getStartupByUserId(dbUser._id) : null;
    const isOwner = !!ownStartup && String(ownStartup._id) === String(startupId);
    if (!isOwner && !['investor', 'admin'].includes(dbUser.role)) {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    let decks = await getPitchDecks(startupId);
    if (!isOwner && dbUser.role !== 'admin') {
      decks = decks.filter(isPublicActive);
    }

    return NextResponse.json({ success: true, decks });
  } catch (error) {
    console.error('Pitch deck list error:', error.name || error.message || 'UnknownError');
    return NextResponse.json(
      { success: false, message: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    // Role and account state come from the database, not only the signed token.
    const dbUser = await findUserById(user.id);
    if (!dbUser || dbUser.status === 'suspended' || dbUser.role !== 'startup') {
      return NextResponse.json(
        { success: false, message: 'Only active founders can upload pitch decks' },
        { status: 403 }
      );
    }

    const startup = await getStartupByUserId(dbUser._id);
    if (!startup) {
      return NextResponse.json(
        { success: false, message: 'Please create your startup profile before uploading a pitch deck' },
        { status: 400 }
      );
    }

    // Reject oversized requests before buffering the multipart body.
    const declaredLength = Number(request.headers.get('content-length') || 0);
    if (declaredLength > MAX_UPLOAD_BYTES + UPLOAD_OVERHEAD_BYTES) {
      return NextResponse.json(
        { success: false, message: 'Pitch deck file size exceeds the 2MB limit' },
        { status: 413 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || typeof file === 'string') {
      return NextResponse.json({ success: false, message: 'Please select a PDF pitch deck file.' }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { success: false, message: 'Only PDF documents are permitted for pitch decks' },
        { status: 400 }
      );
    }

    if (typeof file.size === 'number' && file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, message: 'Pitch deck file size exceeds the 2MB limit' },
        { status: 413 }
      );
    }

    // Check the signature first so an invalid file is never fully buffered.
    const signature = Buffer.from(await file.slice(0, 5).arrayBuffer());
    if (signature.toString('latin1') !== '%PDF-') {
      return NextResponse.json({ success: false, message: 'The selected file is not a valid PDF document.' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, message: 'Pitch deck file size exceeds the 2MB limit' },
        { status: 400 }
      );
    }

    const title = String(formData.get('title') || '').trim() || `${startup.startupName} - Pitch Deck`;
    const notes = String(formData.get('notes') || '').trim();
    const visibility = String(formData.get('visibility')) === 'private' ? 'private' : 'public';
    const deckId = new mongoose.Types.ObjectId().toString();
    const existingDecks = await getPitchDecks(startup._id);

    const deck = await addPitchDeck({
      _id: deckId,
      startupId: startup._id,
      title,
      fileName: file.name,
      fileSize: bytes.length,
      fileUrl: `/api/pitch-decks/file/${deckId}`,
      fileData: bytes.toString('base64'),
      version: existingDecks.length + 1,
      notes,
      visibility,
      isActive: true,
    });

    return NextResponse.json({
      success: true,
      message: 'Pitch deck uploaded successfully',
      deck,
    });
  } catch (error) {
    console.error('Pitch deck upload error:', error.name || error.message || 'UnknownError');
    return NextResponse.json(
      { success: false, message: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}
