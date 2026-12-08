import { MapPin, PhoneCall } from 'lucide-react';
import { Button, mapsLink, telLink } from 'cim-atoms';
import { useHomeContent } from '@/hooks/useHomeContent';

export function VisitSection() {
  const content = useHomeContent();
  return (
    <section className="py-6 sm:py-10" aria-labelledby="visit-heading">
      <div className="rounded-lg bg-primary text-primary-foreground p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 id="visit-heading" className="text-xl sm:text-2xl font-bold">
            Visit us in Kolkata
          </h2>
          <p className="mt-1 text-sm sm:text-base opacity-90 flex items-start gap-2">
            <MapPin className="w-5 h-5 mt-0.5 shrink-0" />
            {content.address}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button asChild className="h-12 px-6 font-semibold bg-gold text-gold-foreground hover:bg-gold/90">
            <a href={telLink(content.phone)}>
              <PhoneCall />
              Call {content.phone}
            </a>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-12 px-6 font-semibold bg-transparent text-primary-foreground border-primary-foreground/40 hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <a
              href={mapsLink(content.address)}
              target="_blank"
              rel="noreferrer"
            >
              Get directions
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
