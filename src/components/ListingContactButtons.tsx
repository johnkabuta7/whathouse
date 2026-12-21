import { MessageCircle, Phone } from 'lucide-react';
import { waDigits, telNumber } from '@/lib/phone';
import { useProfile } from '@/hooks/use-data';
import { cn } from '@/lib/utils';

/** Boutons WhatsApp et Appel vers l'agent d'une annonce ; rien si aucun numéro n'est connu. */
export function ListingContactButtons({ phone, message, size = 'md', className }: {
  phone?: string | null; message?: string; size?: 'sm' | 'md'; className?: string;
}) {
  const digits = waDigits(phone);
  if (!digits) return null;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const base = size === 'sm'
    ? 'h-7 px-2 text-[11px] gap-1 rounded-full'
    : 'h-9 px-3.5 text-[13px] gap-1.5 rounded-full';
  const icon = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <a
        href={`https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`}
        target="_blank" rel="noopener noreferrer" onClick={stop}
        aria-label="Contacter sur WhatsApp"
        className={cn('flex-1 inline-flex items-center justify-center font-semibold bg-[#25D366] text-white hover:opacity-90 transition', base)}
      >
        <MessageCircle className={icon} />WhatsApp
      </a>
      <a
        href={`tel:${telNumber(phone)}`} onClick={stop}
        aria-label="Appeler"
        className={cn('flex-1 inline-flex items-center justify-center font-semibold bg-primary text-primary-foreground hover:opacity-90 transition', base)}
      >
        <Phone className={icon} />Appeler
      </a>
    </div>
  );
}

/** Les mêmes boutons, à partir de l'auteur de l'annonce : son numéro est lu dans son profil. */
export function OwnerContactButtons({ userId, ...rest }: { userId?: string | null; message?: string; size?: 'sm' | 'md'; className?: string }) {
  const { data: owner } = useProfile(userId || '');
  return <ListingContactButtons phone={(owner as any)?.phone} {...rest} />;
}
