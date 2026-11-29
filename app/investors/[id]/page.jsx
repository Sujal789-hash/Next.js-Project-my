'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  IndianRupee,
  Layers,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '@/app/dashboard/layout';
import BookingModal from '@/components/meetings/BookingModal';
import InvestorAvatar from '@/components/investor/InvestorAvatar';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { formatINR } from '@/lib/currency';

export default function InvestorProfilePage() {
  const params = useParams();
  const router = useRouter();
  const investorId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [investor, setInvestor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [messageSending, setMessageSending] = useState(false);
  const [messageError, setMessageError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadInvestor() {
      if (!investorId) {
        setError('Investor not found.');
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`/api/investors/${encodeURIComponent(investorId)}`);
        const data = await res.json();
        if (!res.ok || !data.success || !data.investor) {
          throw new Error(data.message || 'Investor not found.');
        }
        if (!cancelled) setInvestor(data.investor);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to load this investor profile.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInvestor();
    return () => {
      cancelled = true;
    };
  }, [investorId]);

  const handleMessage = async () => {
    if (!investor?.userId) return;
    setMessageSending(true);
    setMessageError('');

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: investor.userId,
          content: `Hello ${investor.fullName}, I am interested in connecting regarding our pitch materials.`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Unable to start the conversation.');
      }
      router.push('/messages');
    } catch (err) {
      setMessageError(err.message || 'Unable to start the conversation.');
    } finally {
      setMessageSending(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingSpinner fullScreen label="Loading investor profile..." />
      </DashboardLayout>
    );
  }

  if (error || !investor) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-2xl rounded-3xl border border-sage/60 bg-white p-10 text-center shadow-card">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-forest opacity-60" />
          <h1 className="text-lg font-bold text-charcoal">Investor profile unavailable</h1>
          <p className="mt-2 text-xs text-charcoal-muted">{error || 'Investor not found.'}</p>
          <Link href="/discover" className="mt-5 inline-flex">
            <Button size="sm" variant="outline">
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              Back to Discovery
            </Button>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const verificationBadge = investor.isDemo ? (
    <Badge variant="amber" size="sm">
      <Sparkles className="h-3 w-3" />
      Demo / Unverified
    </Badge>
  ) : investor.isVerified ? (
    <Badge variant="gold" size="sm">
      Verified Partner
    </Badge>
  ) : (
    <Badge variant="sage" size="sm">
      Unverified
    </Badge>
  );

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest transition-colors hover:text-emerald"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to investor discovery
        </Link>

        {investor.isDemo && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            <p className="flex items-center gap-2 font-bold">
              <Sparkles className="h-4 w-4" />
              Demo profile — sample data only
            </p>
            <p className="mt-1 leading-relaxed">
              This is a fictional investor profile created to demonstrate PitchConnect. It does not represent a real
              person, investment firm, fund, or investment record. It is unverified and should not be treated as an
              endorsement or investment claim.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="space-y-5 lg:col-span-2">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <InvestorAvatar
                name={investor.fullName}
                image={investor.profileImage}
                className="h-24 w-24 rounded-3xl"
                textClassName="text-3xl"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight text-charcoal">{investor.fullName}</h1>
                  {verificationBadge}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-emerald-hover">
                  <Building2 className="h-4 w-4" />
                  {investor.title} • {investor.organization}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-charcoal-muted">
                  <MapPin className="h-3.5 w-3.5 text-forest" />
                  {investor.location}
                </p>
              </div>
            </div>

            <div className="border-t border-sage/40 pt-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-charcoal">Professional biography</h2>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{investor.biography}</p>
            </div>

            <div className="grid grid-cols-1 gap-5 border-t border-sage/40 pt-4 sm:grid-cols-2">
              <div>
                <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-charcoal">
                  <Briefcase className="h-3.5 w-3.5 text-forest" />
                  Areas of investment
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(investor.investmentInterests || []).map((interest) => (
                    <Badge key={interest} variant="sage" size="sm">
                      {interest}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-charcoal">
                  <Layers className="h-3.5 w-3.5 text-forest" />
                  Industries of interest
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(investor.preferredIndustries || []).map((industry) => (
                    <Badge key={industry} variant="emerald" size="sm">
                      {industry}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-charcoal-muted">Typical check size</p>
              <p className="mt-1 flex items-center gap-1.5 text-lg font-extrabold text-forest">
                <IndianRupee className="h-4 w-4" />
                {formatINR(investor.checkSizeMin)} – {formatINR(investor.checkSizeMax)}
              </p>
            </div>

            <div className="border-t border-sage/40 pt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-charcoal-muted">Preferred stages</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(investor.preferredStages || []).map((stage) => (
                  <Badge key={stage} variant="forest" size="sm">
                    {stage}
                  </Badge>
                ))}
              </div>
            </div>

            {Number(investor.yearsExperience) > 0 && (
              <div className="border-t border-sage/40 pt-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-charcoal-muted">Experience</p>
                <p className="mt-1 text-sm font-semibold text-charcoal">{investor.yearsExperience} years</p>
              </div>
            )}

            {investor.linkedinUrl && !investor.isDemo && (
              <div className="border-t border-sage/40 pt-3">
                <a
                  href={investor.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-forest hover:text-emerald"
                >
                  LinkedIn profile
                </a>
              </div>
            )}

            <div className="space-y-2 border-t border-sage/40 pt-4">
              {investor.isDemo ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-center text-[11px] font-medium leading-relaxed text-amber-900">
                  Demo profile — preview only. Booking and messaging are disabled for fictional profiles.
                </p>
              ) : (
                <>
                  <Button className="w-full" size="sm" onClick={() => setBookingOpen(true)}>
                    <Calendar className="mr-1 h-3.5 w-3.5" />
                    Request Pitch Slot
                  </Button>
                  <Button
                    className="w-full"
                    size="sm"
                    variant="secondary"
                    isLoading={messageSending}
                    disabled={!investor.userId}
                    onClick={handleMessage}
                  >
                    <MessageSquare className="mr-1 h-3.5 w-3.5" />
                    Message Investor
                  </Button>
                  {messageError && <p className="text-[11px] font-medium text-red-600">{messageError}</p>}
                </>
              )}
            </div>
          </Card>
        </div>
      </div>

      <BookingModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        investor={investor}
        onBookingSuccess={() => {
          router.push('/meetings');
        }}
      />
    </DashboardLayout>
  );
}
