'use client';
import React from 'react';
import { Calendar, Clock, Video, AlertCircle, User, Building } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Badge from '@/components/ui/Badge';

const VARIANTS = {
  Accepted: 'emerald',
  Pending: 'amber',
  Rejected: 'red',
  Cancelled: 'red',
  Completed: 'sage',
};

export default function MeetingDetailsModal({ meeting, onClose }) {
  if (!meeting) return null;

  return (
    <Modal
      isOpen={!!meeting}
      onClose={onClose}
      title="Meeting Details"
      subtitle={`${meeting.date} at ${meeting.startTime}`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-sage/40 border border-sage">
          <p className="font-bold text-sm text-charcoal">{meeting.agenda}</p>
          <Badge variant={VARIANTS[meeting.status] || 'forest'} size="sm">{meeting.status}</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-charcoal-muted">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-forest" /> {meeting.date}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-forest" /> {meeting.startTime} - {meeting.endTime} ({meeting.duration || 30} mins)
          </span>
          {meeting.investorName && (
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-forest" /> {meeting.investorName}
              {meeting.investorOrganization ? ` · ${meeting.investorOrganization}` : ''}
            </span>
          )}
          {meeting.startupName && (
            <span className="flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-forest" /> {meeting.startupName}
              {meeting.founderName ? ` · ${meeting.founderName}` : ''}
            </span>
          )}
        </div>

        {meeting.description && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-charcoal-muted mb-1">Description</p>
            <p className="text-xs text-charcoal whitespace-pre-wrap">{meeting.description}</p>
          </div>
        )}

        {meeting.rejectionReason && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span><strong>Reason:</strong> {meeting.rejectionReason}</span>
          </div>
        )}
        {meeting.cancellationReason && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span><strong>Cancellation reason:</strong> {meeting.cancellationReason}</span>
          </div>
        )}

        {meeting.status === 'Accepted' && meeting.meetingLink && (
          <a
            href={meeting.meetingLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-forest text-white hover:bg-forest-light transition-colors"
          >
            <Video className="w-3.5 h-3.5" /> Join meeting
          </a>
        )}
      </div>
    </Modal>
  );
}
