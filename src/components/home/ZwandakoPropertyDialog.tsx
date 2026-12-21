import { ArrowRight, MapPin, Home as HomeIcon, Ruler } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { htmlToText } from '@/lib/html';
import { ListingContactButtons } from '@/components/ListingContactButtons';
import { contactPhoneIn } from '@/lib/phone';

const first = (v: any) => (Array.isArray(v) ? v[0] : v) || '';

/** Champs utiles d'une annonce publiée sur zwandako.com. */
export function propertyInfo(p: any) {
  const terms: any[] = (p?._embedded?.['wp:term'] || []).flat().filter(Boolean);
  const meta = p?.property_meta || {};
  const amount = Number(first(meta.fave_property_price));
  const price = amount > 0
    ? [`${amount.toLocaleString('fr-FR')} ${first(meta.fave_currency)}`.trim(), first(meta.fave_property_price_postfix)].filter(Boolean).join(' · ')
    : '';
  const size = first(meta.fave_property_size);
  return {
    img: p?._embedded?.['wp:featuredmedia']?.[0]?.source_url || p?.jetpack_featured_media_url || p?.thumbnail || '',
    title: htmlToText(p?.title?.rendered) || 'Propriété',
    author: p?._embedded?.author?.[0]?.name || p?.author_name || 'Auteur Zwandako',
    type: terms.find(t => t.taxonomy === 'property_type')?.name || '',
    status: terms.find(t => t.taxonomy === 'property_status')?.name || '',
    place: terms.filter(t => /city|area|state/.test(t.taxonomy || '')).map(t => t.name).filter((n, i, a) => a.indexOf(n) === i).slice(0, 3).join(', '),
    price,
    size: size ? `${size} ${first(meta.fave_property_size_prefix)}`.trim() : '',
    description: htmlToText(p?.content?.rendered || p?.excerpt?.rendered),
    phone: contactPhoneIn(htmlToText(p?.content?.rendered)),
    link: typeof p?.link === 'string' && /^https?:\/\//i.test(p.link) ? p.link : 'https://zwandako.com',
  };
}

/** Une annonce Zwandako ouverte dans Whathouse ; seul « Voir l'annonce » mène à zwandako.com. */
export function ZwandakoPropertyDialog({ property, onClose }: { property: any | null; onClose: () => void }) {
  const info = property ? propertyInfo(property) : null;
  return (
    <Dialog open={!!property} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent data-no-swipe className="wh-desktop-blue w-[calc(100vw-1.5rem)] max-w-2xl p-0 gap-0 overflow-hidden max-h-[90dvh] flex flex-col rounded-2xl">
        {info && (
          <>
            <div className="relative h-[200px] sm:h-[280px] bg-muted shrink-0">
              {info.img && <img src={info.img} alt={info.title} className="h-full w-full object-cover" />}
              {info.status && (
                <span className="absolute top-3 left-3 bg-primary text-primary-foreground text-[12px] font-semibold px-2.5 py-1">{info.status}</span>
              )}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-3">
              <DialogTitle className="text-[20px] sm:text-[22px] font-bold leading-snug text-navy dark:text-foreground pr-6">{info.title}</DialogTitle>
              {info.price && <p className="text-[20px] font-bold text-primary">{info.price}</p>}
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-muted-foreground">
                {info.place && <li className="flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" />{info.place}</li>}
                {info.type && <li className="flex items-center gap-1.5"><HomeIcon className="h-4 w-4 shrink-0" />{info.type}</li>}
                {info.size && <li className="flex items-center gap-1.5"><Ruler className="h-4 w-4 shrink-0" />{info.size}</li>}
              </ul>
              <DialogDescription className="text-[14px] leading-relaxed text-foreground whitespace-pre-line">
                {info.description || "Le détail de cette annonce est disponible sur Zwandako."}
              </DialogDescription>
            </div>
            {info.phone && (
              <div className="shrink-0 border-t border-border px-4 pt-3 bg-card">
                <ListingContactButtons phone={info.phone} message={`Bonjour, je suis intéressé par votre annonce « ${info.title} » : ${info.link}`} />
              </div>
            )}
            <div className={`shrink-0 p-4 flex items-center justify-between gap-3 bg-card ${info.phone ? '' : 'border-t border-border'}`}>
              <span className="flex items-center gap-2 min-w-0">
                <span className="h-8 w-8 rounded-full bg-navy text-navy-foreground text-[12px] font-bold flex items-center justify-center shrink-0">{info.author[0]?.toUpperCase()}</span>
                <span className="text-[13px] text-foreground truncate">{info.author}</span>
              </span>
              <a href={info.link} target="_blank" rel="noopener noreferrer"
                className="shrink-0 h-10 px-5 rounded-lg bg-primary text-primary-foreground text-[14px] font-semibold flex items-center gap-2 hover:opacity-90 transition">
                Voir l'annonce<ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
