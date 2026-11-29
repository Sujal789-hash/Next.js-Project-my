'use client';
import React, { useState, useEffect } from 'react';
import {
  CheckCircle,
  AlertCircle,
  PlusCircle,
  Users,
} from 'lucide-react';
import DashboardLayout from '@/app/dashboard/layout';
import CalendarView from '@/components/meetings/CalendarView';
import RecentMeetings from '@/components/dashboard/RecentMeetings';
import BookingModal from '@/components/meetings/BookingModal';
import MeetingDetailsModal from '@/components/meetings/MeetingDetailsModal';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

export default function MeetingsPage() {
  const [user, setUser] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [investors, setInvestors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [requestTab, setRequestTab] = useState('all'); // 'all' | 'incoming' | 'outgoing'
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedInvestorId, setSelectedInvestorId] = useState('');
  const [selectedInvestor, setSelectedInvestor] = useState(null);
  const [detailMeeting, setDetailMeeting] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const loadMeetings = async () => {
    try {
      const [meRes, meetRes, invRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/meetings'),
        fetch('/api/investors'),
      ]);

      const me = meRes.ok ? await meRes.json() : {};
      const meetData = meetRes.ok ? await meetRes.json() : { meetings: [] };
      const invData = invRes.ok ? await invRes.json() : { investors: [] };

      setUser(me.user || null);
      setMeetings(meetData.meetings || []);
      setInvestors(invData.investors || []);
    } catch (e) {
      setActionError('Unable to load meeting data. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeetings();
  }, []);

  const bookableInvestors = investors.filter((i) => !i.isDemo);

  useEffect(() => {
    if (bookableInvestors.length === 0) return;
    if (!bookableInvestors.some((i) => i._id === selectedInvestorId)) {
      setSelectedInvestorId(bookableInvestors[0]._id);
    }
  }, [investors, selectedInvestorId]);

  const handleUpdateStatus = async (meetingId, status) => {
    setBusyId(meetingId);
    setActionMessage('');
    setActionError('');
    try {
      const res = await fetch(`/api/meetings/${meetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Unable to update the meeting');
      }
      setActionMessage(`Meeting marked as ${status.toLowerCase()}`);
      setDetailMeeting(null);
      await loadMeetings();
    } catch (e) {
      setActionError(e.message || 'Unable to update the meeting');
    } finally {
      setBusyId(null);
    }
  };

  const handleStartBooking = () => {
    const chosen = bookableInvestors.find((i) => i._id === selectedInvestorId);
    if (!chosen) {
      setActionError('Please select an investor before scheduling a meeting.');
      return;
    }
    setActionError('');
    setSelectedInvestor(chosen);
    setBookingOpen(true);
  };

  const isStartup = user?.role === 'startup';
  const isInvestor = user?.role === 'investor';
  const isAdmin = user?.role === 'admin';

  const incoming = isInvestor
    ? meetings.filter((m) => String(m.investorUserId) === String(user.id))
    : isAdmin
    ? meetings
    : [];
  const outgoing = isStartup
    ? meetings.filter((m) => String(m.founderUserId) === String(user.id))
    : isAdmin
    ? meetings
    : [];
  const tabMeetings =
    requestTab === 'incoming' ? incoming : requestTab === 'outgoing' ? outgoing : meetings;

  const pendingCount = meetings.filter((m) => m.status === 'Pending').length;
  const acceptedCount = meetings.filter((m) => m.status === 'Accepted').length;

  if (loading) return <DashboardLayout><LoadingSpinner fullScreen label="Loading your pitch calendar..." /></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sage/60">
          <div>
            <h1 className="text-2xl font-extrabold text-charcoal tracking-tight flex items-center gap-2">
              <span>Pitch Meeting & Calendar Synchronizer</span>
            </h1>
            <p className="text-xs text-charcoal-muted mt-1">
              Request a pitch, track responses, and view confirmed sessions on one calendar.
            </p>
          </div>

          <div className="bg-white border border-sage rounded-xl p-1 flex items-center text-xs">
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                viewMode === 'calendar' ? 'bg-forest text-white' : 'text-charcoal hover:bg-sage/40'
              }`}
            >
              Calendar View
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                viewMode === 'list' ? 'bg-forest text-white' : 'text-charcoal hover:bg-sage/40'
              }`}
            >
              List View ({meetings.length})
            </button>
          </div>
        </div>

        {actionMessage && (
          <div role="status" className="p-4 rounded-2xl bg-emerald/15 border border-emerald/30 text-emerald-hover text-xs font-semibold flex items-center gap-2">
            <CheckCircle className="w-4 h-4" /> <span>{actionMessage}</span>
          </div>
        )}
        {actionError && (
          <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> <span>{actionError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white border border-sage/60 text-xs shadow-sm">
            <span className="text-[10px] text-charcoal-muted uppercase block">Total Sessions</span>
            <span className="text-xl font-extrabold text-charcoal mt-0.5 block">{meetings.length}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-sage/60 text-xs shadow-sm">
            <span className="text-[10px] text-emerald-hover uppercase block">Accepted / Confirmed</span>
            <span className="text-xl font-extrabold text-emerald mt-0.5 block">{acceptedCount}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-sage/60 text-xs shadow-sm">
            <span className="text-[10px] text-amber-700 uppercase block">Awaiting Decision</span>
            <span className="text-xl font-extrabold text-amber-600 mt-0.5 block">{pendingCount}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-sage/60 text-xs shadow-sm">
            <span className="text-[10px] text-forest uppercase block">Slot Protection</span>
            <span className="text-xs font-bold text-forest mt-1.5 block">Overlap check active</span>
          </div>
        </div>

        {isStartup && (
          <Card className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="w-full sm:max-w-sm">
                <Select
                  id="booking-investor"
                  label="Select Investor"
                  value={selectedInvestorId}
                  onChange={(e) => setSelectedInvestorId(e.target.value)}
                  options={[
                    { value: '', label: 'Choose an investor...' },
                    ...bookableInvestors.map((i) => ({
                      value: i._id,
                      label: `${i.fullName} — ${i.organization}`,
                    })),
                  ]}
                />
              </div>
              <Button size="sm" variant="primary" onClick={handleStartBooking} disabled={bookableInvestors.length === 0}>
                <PlusCircle className="w-4 h-4 mr-1" /> Schedule Pitch
              </Button>
              {bookableInvestors.length === 0 && (
                <p className="text-xs text-charcoal-muted">No real investor profiles are available to book yet.</p>
              )}
            </div>
          </Card>
        )}

        <div className="flex items-center gap-2">
          <div className="bg-white border border-sage rounded-xl p-1 flex items-center text-xs">
            {[
              { key: 'all', label: `All (${meetings.length})` },
              { key: 'incoming', label: `Incoming (${incoming.length})` },
              { key: 'outgoing', label: `Outgoing (${outgoing.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setRequestTab(tab.key)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  requestTab === tab.key ? 'bg-forest text-white' : 'text-charcoal hover:bg-sage/40'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-charcoal-muted flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> Meeting requests
          </span>
        </div>

        {viewMode === 'calendar' ? (
          <div className="space-y-6">
            <CalendarView meetings={tabMeetings} onEventClick={setDetailMeeting} />
            <div className="space-y-3">
              <h3 className="text-base font-bold text-charcoal">Session Queue Details</h3>
              <RecentMeetings
                meetings={tabMeetings}
                role={user?.role || 'startup'}
                onUpdateStatus={handleUpdateStatus}
                onViewDetails={setDetailMeeting}
                busyId={busyId}
              />
            </div>
          </div>
        ) : (
          <Card className="space-y-4">
            <div className="pb-3 border-b border-sage/40">
              <h3 className="text-base font-bold text-charcoal">All Scheduled Meetings</h3>
              <p className="text-xs text-charcoal-muted">Filterable log of all investor interactions</p>
            </div>
            <RecentMeetings
              meetings={tabMeetings}
              role={user?.role || 'startup'}
              onUpdateStatus={handleUpdateStatus}
              onViewDetails={setDetailMeeting}
              busyId={busyId}
            />
          </Card>
        )}

        <BookingModal
          isOpen={bookingOpen}
          onClose={() => setBookingOpen(false)}
          investor={selectedInvestor}
          onBookingSuccess={() => loadMeetings()}
        />
        <MeetingDetailsModal meeting={detailMeeting} onClose={() => setDetailMeeting(null)} />
      </div>
    </DashboardLayout>
  );
}
