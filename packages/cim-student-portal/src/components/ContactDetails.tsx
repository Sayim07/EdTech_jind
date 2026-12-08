import { Globe, Mail, MapPin, MessageCircle, PhoneCall, SquarePlay, Users } from 'lucide-react';
import { cn, safeLink, telLink, whatsappLink } from 'cim-atoms';
import { useHomeContent } from '@/hooks/useHomeContent';

/** Address, phone and whichever other ways of reaching us the admin has filled in. */
export function ContactDetails({ iconClass, className }: { iconClass?: string; className?: string }) {
  const c = useHomeContent();
  const rows = [
    { Icon: MapPin, text: c.address, to: '' },
    { Icon: PhoneCall, text: c.phone, to: telLink(c.phone) },
    { Icon: MessageCircle, text: c.whatsapp && 'WhatsApp us', to: whatsappLink(c.whatsapp) },
    { Icon: Mail, text: c.email, to: `mailto:${c.email}` },
    { Icon: Users, text: safeLink(c.facebook) && 'Facebook', to: safeLink(c.facebook) },
    { Icon: Globe, text: safeLink(c.instagram) && 'Instagram', to: safeLink(c.instagram) },
    { Icon: SquarePlay, text: safeLink(c.youtube) && 'YouTube', to: safeLink(c.youtube) },
  ].filter((r) => r.text);

  return (
    <ul className={cn('space-y-3 text-sm', className)}>
      {rows.map(({ Icon, text, to }) => (
        <li key={text} className="flex items-start gap-2.5">
          <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconClass)} />
          {to ? (
            <a href={to} className="underline-offset-4 hover:underline" {...(to.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              {text}
            </a>
          ) : (
            <span className="whitespace-pre-line">{text}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
