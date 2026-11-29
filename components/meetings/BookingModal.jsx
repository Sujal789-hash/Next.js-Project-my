'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Clock, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';

export default function BookingModal({
  isOpen,
  onClose,
  investor,
  onBookingSuccess,
}) {
  const localDateString = (value = new Date()) => {
    const offset = value.getTimezoneOffset() * 60000;
    return new Date(value.getTime() - offset).toISOString().split('T')[0];
  };

  const [date, setDate] = useState(() => {
    // Default to 3 days from now, using local calendar date (not UTC).
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return localDateString(d);
  });
  const [startTime, setStartTime] = useState('10:00');
  const [duration, setDuration] = useState('30');
  const [agenda, setAgenda] = useState('Seed Round Overview & Product Demo');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const successTimer = useRef(null);

  useEffect(() => () => {
    if (successTimer.current) clearTimeout(successTimer.current);
  }, []);

  const timeSlots = [
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '13:00',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!investor) return;
    setError('');

    const requestedAt = new Date(`${date}T${startTime}:00`);
    if (Number.isNaN(requestedAt.getTime()) || requestedAt.getTime() <= Date.now()) {
      setError('Please choose a future date and time.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investorId: investor._id,
          date,
          startTime,
          duration: Number(duration),
          agenda,
          description,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to request meeting');
      }

      setSuccess(true);
      successTimer.current = setTimeout(() => {
        setSuccess(false);
        onClose();
        if (onBookingSuccess) onBookingSuccess(data.meeting);
      }, 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!investor) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Request Investor Pitch Meeting"
      subtitle={`Booking session with ${investor.fullName} (${investor.organization})`}
    >
      {success ? (
        <div className="py-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald/20 text-emerald flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h4 className="text-lg font-bold text-charcoal">Meeting Request Sent!</h4>
          <p className="text-xs text-charcoal-muted max-w-sm mx-auto">
            Your pitch request for {date} at {startTime} has been submitted. You will be notified when the partner accepts.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3 bg-sage/40 rounded-xl border border-sage flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-forest">{investor.fullName}</p>
              <p className="text-charcoal-muted">{investor.organization}</p>
            </div>
            <span
              className={`text-[11px] font-semibold bg-white px-2.5 py-1 rounded-lg border ${
                investor.isDemo
                  ? 'text-amber-800 border-amber-300'
                  : investor.isVerified
                  ? 'text-gold-dark border-gold/40'
                  : 'text-charcoal-muted border-sage'
              }`}
            >
              {investor.isDemo ? 'Demo Profile' : investor.isVerified ? 'Verified Partner' : 'Unverified'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Meeting Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              min={localDateString()}
            />

            <Select
              id="meeting-start-time"
              label="Preferred Slot (24h)"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              options={timeSlots.map((slot) => ({ value: slot, label: slot }))}
            />

            <Select
              id="meeting-duration"
              label="Meeting Duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              options={[15, 30, 45, 60].map((mins) => ({
                value: String(mins),
                label: `${mins} minutes`,
              }))}
            />
          </div>

          <Input
            label="Meeting Agenda / Purpose"
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            placeholder="e.g. Series Seed Round Pitch & Live Product Demo"
            required
          />

          <div>
            <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
              Pitch Highlights & Focus Questions
            </label>
            <textarea
              rows={3}
              className="w-full bg-white border border-sage-dark/60 rounded-xl p-3 text-sm text-charcoal focus:outline-none focus:border-forest focus:ring-2 focus:ring-forest/20"
              placeholder="Briefly state your current traction, ARR, customer pilots, or specific topics you wish to review during this meeting..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="pt-3 border-t border-sage/40 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={loading}
            >
              Submit Pitch Request
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

