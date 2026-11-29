import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import {
  getVerifications,
  updateVerificationStatus,
  createNotification,
  setStartupVerified,
  setInvestorVerified,
  setUserVerified,
  findUserById,
} from '@/lib/dataService';

async function requireAdmin(request) {
  const tokenUser = getUserFromRequest(request);
  if (!tokenUser) return null;

  const user = await findUserById(tokenUser.id);
  if (!user || user.role !== 'admin' || user.status === 'suspended') return null;
  return user;
}

export async function GET(request) {
  try {
    const user = await requireAdmin(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Admin access required' }, { status: 403 });
    }

    const verifications = await getVerifications();
    return NextResponse.json({ success: true, verifications });
  } catch (error) {
    console.error('Admin verify error:', error.name || error.message || 'UnknownError');
    return NextResponse.json({ success: false, message: 'An unexpected error occurred. Please try again.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await requireAdmin(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { verificationId, status, adminNotes } = body;

    if (!verificationId || !['Approved', 'Rejected'].includes(status)) {
      return NextResponse.json({ success: false, message: 'Invalid verification payload' }, { status: 400 });
    }

    // Persist the verification decision with the administrator's database ID
    // for the audit trail. Lean documents expose `_id`, not `id`.
    const adminId = String(user._id || user.id);
    const updated = await updateVerificationStatus(verificationId, status, adminNotes, adminId);
    if (!updated) {
      return NextResponse.json({ success: false, message: 'Verification record not found' }, { status: 404 });
    }
    if (!updated.reviewedBy || updated.reviewedBy.toString() !== adminId) {
      console.error('Verification reviewer audit mismatch:', verificationId);
      return NextResponse.json(
        { success: false, message: 'The review was saved but its reviewer audit could not be confirmed. Please retry.' },
        { status: 500 }
      );
    }

    // Persist the resulting verified flag to the actual target documents.
    if (status === 'Approved') {
      if (updated.targetType === 'startup') {
        await setStartupVerified(updated.targetId, true);
      } else if (updated.targetType === 'investor') {
        await setInvestorVerified(updated.targetId, true);
      }
      await setUserVerified(updated.userId, true);
    }

    // Notify the affected user.
    await createNotification({
      userId: updated.userId,
      title: `Profile Verification: ${status}`,
      message: `Your ${updated.targetType} credential verification was ${status.toLowerCase()} by platform compliance.`,
      type: 'verification',
      link: '/profile',
    });

    return NextResponse.json({
      success: true,
      message: `Verification record marked as ${status}`,
      verification: updated,
    });
  } catch (error) {
    console.error('Admin verify error:', error.name || error.message || 'UnknownError');
    return NextResponse.json({ success: false, message: 'An unexpected error occurred. Please try again.' }, { status: 500 });
  }
}
