import { useEffect, useState } from 'react';
import { inApp } from '@/lib/nativeApp';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Printer, XCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { Button, CimLoader } from 'cim-atoms';
import { rpc, verifyEmail } from 'cim-cloud';
import Logo from '@/assets/logo.png';

interface Certificate {
  valid: boolean;
  code?: string;
  userName?: string;
  courseTitle?: string;
  issuedAt?: number;
}

/** Anyone can open this, for example by scanning the code on a printed certificate. */
export function VerifyCertificate() {
  const { code = '' } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['certificate', code], queryFn: () => rpc<Certificate>('verifyCertificate', { code }) });
  const [qr, setQr] = useState('');

  useEffect(() => {
    void QRCode.toDataURL(window.location.origin + window.location.pathname, { margin: 1, width: 240 }).then(setQr, () => setQr(''));
  }, [code]);

  if (isLoading) return <CimLoader fullPage />;
  if (error) return <p role="alert" className="py-20 text-center text-sm text-destructive">{error.message}</p>;
  if (!data?.valid) {
    return (
      <div className="py-20 text-center">
        <XCircle className="mx-auto h-12 w-12 text-destructive" />
        <h1 className="mt-3 text-xl font-bold">No certificate has this number</h1>
        <p className="mt-1 text-muted-foreground">{code}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="flex items-center gap-2 font-semibold text-success"><BadgeCheck className="h-5 w-5" /> This certificate is genuine</p>
        {!inApp() && <Button variant="outline" onClick={() => window.print()}><Printer /> Print or save as PDF</Button>}
      </div>
      <article className="print-sheet rounded-xl border-8 border-double border-[#302080] bg-white p-6 text-center text-black sm:p-12">
        <img src={Logo} alt="Central Institute of Management" className="mx-auto h-16 w-auto" />
        <p className="mt-6 text-sm uppercase tracking-[0.3em]">Certificate of completion</p>
        <p className="mt-6 text-sm">This certifies that</p>
        <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">{data.userName}</h1>
        <p className="mt-4 text-sm">has completed the course</p>
        <h2 className="mt-2 text-xl font-bold sm:text-2xl">{data.courseTitle}</h2>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-6 text-left text-sm">
          <div>
            <p>Issued on {new Date(data.issuedAt!).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <p>Certificate number: <strong>{data.code}</strong></p>
          </div>
          {qr && <img src={qr} alt="QR code that opens this page" className="h-28 w-28" />}
        </div>
      </article>
    </div>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  // Runs once: the link works a single time
  const { isLoading, error } = useQuery({
    queryKey: ['verify-email', token],
    queryFn: async () => {
      await verifyEmail(token);
      return true;
    },
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (isLoading) return <CimLoader fullPage />;
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      {error ? <XCircle className="mx-auto h-12 w-12 text-destructive" /> : <BadgeCheck className="mx-auto h-12 w-12 text-success" />}
      <h1 className="mt-3 text-xl font-bold">{error ? 'This link did not work' : 'Your email is confirmed'}</h1>
      {error && <p className="mt-2 text-muted-foreground">{error.message} You can ask for a new link on your Account page.</p>}
      {/* A full load, so the account is read again now that it is confirmed */}
      <Button asChild className="mt-5 h-11 px-6"><a href="/student/library">Go to my library</a></Button>
    </div>
  );
}
