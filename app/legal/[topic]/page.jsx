import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

const topics = {
  privacy: {
    title: 'Privacy Policy',
  },
  terms: {
    title: 'Terms of Protocol',
  },
  security: {
    title: 'Security Compliance',
  },
};

// These pages are intentionally not indexed: they are drafts, not reviewed policies.
export const metadata = {
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return Object.keys(topics).map((topic) => ({ topic }));
}

export default function LegalPage({ params }) {
  const topic = topics[params.topic];
  if (!topic) notFound();

  return (
    <main className="min-h-screen bg-ivory px-4 py-16">
      <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-sage/60 bg-white p-8 shadow-card">
        <div className="flex items-center gap-2 text-forest">
          <ShieldCheck className="h-5 w-5 text-emerald" />
          <span className="text-xs font-bold uppercase tracking-wider">PitchConnect</span>
        </div>
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          DRAFT — NOT LEGALLY REVIEWED. DO NOT RELY ON THIS PAGE AS A POLICY.
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-charcoal">{topic.title}</h1>
        <p className="text-sm text-charcoal-muted">
          Substantive, organization-specific legal content has not been supplied for this
          deployment. This page is a placeholder draft only. Ask your workspace administrator for
          approved policies before relying on this service.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>
      </div>
    </main>
  );
}
