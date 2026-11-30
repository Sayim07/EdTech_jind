import React from 'react';
import { prisma } from '@/lib/prisma';

export const metadata = { title: 'Verify certificate | CIM India' };
export const dynamic = 'force-dynamic';

export default async function VerifyCertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cleaned = decodeURIComponent(code).trim().slice(0, 64);

  const enrollment = await prisma.enrollment.findUnique({
    where: { certificateCode: cleaned },
    select: {
      completedAt: true,
      user: { select: { name: true } },
      course: { select: { title: true } },
    },
  });
  const valid = Boolean(enrollment && enrollment.completedAt);

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <section className="w-full max-w-lg bg-white rounded-2xl border border-gray-200 p-6 sm:p-8" aria-live="polite">
        <h1 className="text-2xl font-bold text-gray-900">Certificate verification</h1>
        <p className="mt-1 text-sm text-gray-600">
          Certificate number: <span className="font-semibold text-gray-900">{cleaned}</span>
        </p>
        {valid && enrollment ? (
          <div className="mt-6">
            <p className="inline-block rounded-md bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">Valid certificate</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-gray-600">Awarded to</dt>
                <dd className="font-semibold text-gray-900">{enrollment.user.name}</dd>
              </div>
              <div>
                <dt className="text-gray-600">Course</dt>
                <dd className="font-semibold text-gray-900">{enrollment.course.title}</dd>
              </div>
              <div>
                <dt className="text-gray-600">Completed on</dt>
                <dd className="font-semibold text-gray-900">
                  {enrollment.completedAt!.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="mt-6 inline-block rounded-md bg-red-50 px-3 py-1 text-sm font-semibold text-red-800">
            No certificate found with this number.
          </p>
        )}
      </section>
    </main>
  );
}
