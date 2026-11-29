'use client';
import React from 'react';
import Link from 'next/link';
import { Sparkles, Mail, ArrowLeft, AlertCircle } from 'lucide-react';
import Button from '@/components/ui/Button';

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen bg-ivory flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-forest flex items-center justify-center text-white shadow-md">
            <Sparkles className="w-5 h-5 text-emerald" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-forest">
            Pitch<span className="text-emerald">Connect</span>
          </span>
        </Link>
        <h2 className="text-2xl font-extrabold text-charcoal tracking-tight">
          Reset Your Access Password
        </h2>
        <p className="text-xs text-charcoal-muted">
          Account recovery for authorized PitchConnect users.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-xl rounded-3xl border border-sage/60 space-y-6">
          <div className="text-center py-4 space-y-3">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <Mail className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-charcoal">Self-service reset is unavailable</h4>
            <p className="text-xs text-charcoal-muted">
              Password recovery requires an email delivery provider, which is not configured for
              this deployment. No reset instructions can be sent from this page. Please contact
              your workspace administrator to reset your account.
            </p>
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This notice replaces the previous form, which always reported success without
                sending any email.
              </span>
            </div>
            <div className="pt-2">
              <Link href="/login">
                <Button variant="outline" size="sm" className="w-full">
                  <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
                  Return to Sign In
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
