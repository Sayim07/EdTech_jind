import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { Button, Input, MAX_BANNERS, Skeleton, Switch, Textarea, homeContent, safeLink, type HomeBanner, type HomeContent } from 'cim-atoms';
import { db, doc, getDoc, setDoc } from 'cim-cloud';
import { Card, Field, PageHeader } from '@/components/ui/kit';
import { uploadBanner } from '@/lib/lms';

type TextKey = Exclude<keyof HomeContent, 'banners'>;

function Editor({ saved }: { saved: HomeContent }) {
  const qc = useQueryClient();
  const [v, setV] = useState(saved);
  const [uploading, setUploading] = useState<number | null>(null);

  const badLink = [v.noticeLink, ...v.banners.map((b) => b.link)].some((l) => l?.trim() && !safeLink(l));

  const save = useMutation({
    mutationFn: () => setDoc(doc(db, 'settings', 'home'), { ...v, banners: v.banners.filter((b) => b.image || b.title?.trim()) }),
    onSuccess: () => {
      toast.success('Saved. The website shows it now.');
      void qc.invalidateQueries({ queryKey: ['home-settings'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });

  const banner = (at: number, change: Partial<HomeBanner>) => setV((all) => ({ ...all, banners: all.banners.map((b, i) => (i === at ? { ...b, ...change } : b)) }));
  const move = (at: number, by: number) =>
    setV((all) => {
      const banners = [...all.banners];
      [banners[at], banners[at + by]] = [banners[at + by], banners[at]];
      return { ...all, banners };
    });

  const pick = async (at: number, file?: File) => {
    if (!file) return;
    setUploading(at);
    try {
      banner(at, { image: await uploadBanner(file) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not upload the picture');
    } finally {
      setUploading(null);
    }
  };

  const text = (key: TextKey, label: string, hint?: string, long?: boolean) => (
    <Field label={label} htmlFor={`w-${key}`} hint={hint}>
      {long ? (
        <Textarea id={`w-${key}`} rows={3} value={v[key]} onChange={(e) => setV((all) => ({ ...all, [key]: e.target.value }))} />
      ) : (
        <Input id={`w-${key}`} className="h-11" value={v[key]} onChange={(e) => setV((all) => ({ ...all, [key]: e.target.value }))} />
      )}
    </Field>
  );

  const saveButton = (
    <Button className="h-11 px-6" disabled={badLink || uploading !== null} onClick={() => save.mutate()} loading={save.isPending}>
      Save changes
    </Button>
  );

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">Banners</h3>
          <Button variant="outline" className="h-10" disabled={v.banners.length >= MAX_BANNERS} onClick={() => setV((all) => ({ ...all, banners: [...all.banners, {}] }))}>
            <Plus /> Add banner
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">Shown in a sliding row at the top of the home page. A wide picture (about 1600 × 600) looks best.</p>
        {v.banners.length === 0 && <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No banners yet.</p>}
        {v.banners.map((b, i) => (
          <div key={i} className="grid gap-3 rounded-lg border border-border p-4 lg:grid-cols-[18rem_1fr]">
            <div className="space-y-2">
              <div className="flex aspect-[8/3] items-center justify-center overflow-hidden rounded-md bg-muted">
                {b.image ? <img src={b.image} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-8 w-8 text-muted-foreground" />}
              </div>
              <Input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={`Picture for banner ${i + 1}`} onChange={(e) => void pick(i, e.target.files?.[0])} />
              {uploading === i && <p className="text-xs text-muted-foreground">Uploading…</p>}
              {b.image && (
                <Button variant="ghost" size="sm" onClick={() => banner(i, { image: '' })}>
                  Remove picture
                </Button>
              )}
            </div>
            <div className="grid content-start gap-3">
              <Input aria-label="Heading" placeholder="Heading" value={b.title ?? ''} onChange={(e) => banner(i, { title: e.target.value })} />
              <Input aria-label="Short text" placeholder="Short text (optional)" value={b.text ?? ''} onChange={(e) => banner(i, { text: e.target.value })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label="Button text" placeholder="Button text (optional)" value={b.buttonLabel ?? ''} onChange={(e) => banner(i, { buttonLabel: e.target.value })} />
                <Input aria-label="Link" placeholder="/test-series or https://…" value={b.link ?? ''} onChange={(e) => banner(i, { link: e.target.value })} />
              </div>
              {b.link?.trim() && !safeLink(b.link) && <p className="text-xs text-destructive">A link starts with / or https://</p>}
              <div className="flex flex-wrap items-center gap-2">
                <label className="mr-auto flex items-center gap-2 text-sm">
                  <Switch checked={!b.hidden} onCheckedChange={(on) => banner(i, { hidden: !on })} /> Show on the website
                </label>
                <Button variant="outline" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button variant="outline" size="icon" aria-label="Move down" disabled={i === v.banners.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                <Button variant="outline" size="icon" aria-label="Remove banner" onClick={() => setV((all) => ({ ...all, banners: all.banners.filter((_, n) => n !== i) }))}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </Card>

      <Card className="space-y-4">
        <h3 className="text-lg font-bold">Top of the home page</h3>
        {text('notice', 'Notice line', 'For example “Admissions open for 2027”. Empty hides it.')}
        {text('noticeLink', 'Notice link', 'Optional. /test-series or https://…')}
        {v.noticeLink.trim() && !safeLink(v.noticeLink) && <p className="text-xs text-destructive">A link starts with / or https://</p>}
        {text('eyebrow', 'Small line above the heading')}
        <div className="grid gap-3 sm:grid-cols-2">
          {text('title', 'Main heading')}
          {text('highlight', 'Coloured end of the heading')}
        </div>
        {text('subtitle', 'Text under the heading', undefined, true)}
      </Card>

      <Card className="space-y-4">
        <h3 className="text-lg font-bold">Contact details</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {text('phone', 'Phone')}
          {text('whatsapp', 'WhatsApp number', 'With country code. Empty hides the button.')}
          {text('email', 'Email', 'Optional')}
          {text('facebook', 'Facebook page', 'https://… (optional)')}
          {text('instagram', 'Instagram', 'https://… (optional)')}
          {text('youtube', 'YouTube channel', 'https://… (optional)')}
        </div>
        {text('address', 'Address', 'Also used for “Get directions”.', true)}
        {text('about', 'Short description in the footer', undefined, true)}
      </Card>

      <div className="flex justify-end">{saveButton}</div>
    </div>
  );
}

/** Banners and basic details of the public website. Admins and developers only. */
export default function Website() {
  const home = useQuery({
    queryKey: ['home-settings'],
    queryFn: async () => homeContent((await getDoc(doc(db, 'settings', 'home'))).data() as Partial<HomeContent> | undefined),
    refetchOnWindowFocus: false,
  });
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Website"
        subtitle="Change the banners, heading and contact details of the home page."
        actions={
          <Button asChild variant="outline" className="h-10">
            <a href="/" target="_blank" rel="noreferrer">
              Open the website
            </a>
          </Button>
        }
      />
      {home.isError && <p role="alert" className="text-sm text-destructive">Could not load the website settings.</p>}
      {home.data ? <Editor saved={home.data} /> : !home.isError && <Skeleton className="h-64 w-full" />}
    </div>
  );
}
