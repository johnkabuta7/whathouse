import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Users, Maximize2, Share2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { FullscreenGallery } from '@/components/FullscreenGallery';
import { useAuth } from '@/contexts/AuthContext';
import { useIsFavorite, useToggleFavorite } from '@/hooks/use-data';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { ListingContactButtons } from '@/components/ListingContactButtons';

/**
 * Public preview of a single listing.
 * URL: /listing/:id  → opens WhatHouse with images + description in full preview.
 * Works for non-authenticated users (e.g. when opened from a WhatsApp link).
 */
export default function ListingPreview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: favorite } = useIsFavorite(id || "");
  const toggleFavorite = useToggleFavorite();
  const [listing, setListing] = useState<any | null>(null);
  const [owner, setOwner] = useState<any | null>(null);
  const [group, setGroup] = useState<any | null>(null);
  const [idx, setIdx] = useState(0);
  const [fsOpen, setFsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!id) { setNotFound(true); setLoading(false); return; }
      const { data, error } = await supabase
        .from('listings')
        .select('*,cities(name)')
        .eq('id', id)
        .maybeSingle();
      if (cancelled) return;
      if (error || !data) { setNotFound(true); setLoading(false); return; }
      setListing(data);
      const [{ data: prof }, { data: grp }] = await Promise.all([
        data.user_id ? supabase.from('profiles').select('first_name,last_name,avatar_url,phone').eq('user_id', data.user_id).maybeSingle() : Promise.resolve({ data: null } as any),
        data.group_id ? supabase.from('groups').select('id,name,image_url').eq('id', data.group_id).maybeSingle() : Promise.resolve({ data: null } as any),
      ]);
      if (cancelled) return;
      setOwner(prof);
      setGroup(grp);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !listing) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground mb-4">Cette annonce n'est plus disponible.</p>
        <Link to="/" className="rounded-full bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold">Retour à l'accueil</Link>
      </div>
    );
  }

  const images: string[] = listing.images || [];
  const agentName = `${owner?.first_name || ''} ${owner?.last_name || ''}`.trim() || 'Agent';
  const zwandakoHref = listing.zwandako_url || (listing.wp_post_id ? `https://zwandako.com/?p=${listing.wp_post_id}` : null);
  const waMessage = `Bonjour, je vous contacte au sujet de votre annonce "${listing.title}" : ${window.location.href}`;

  return (
    <div className="min-h-[100dvh] bg-background pb-24" data-no-swipe>
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border flex items-center gap-2 px-3 py-2" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}>
        <button onClick={() => navigate(-1)} className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-muted">
          <ArrowLeft className="h-5 w-5 text-foreground" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate text-foreground">{listing.title}</p>
          <p className="text-[11px] text-muted-foreground truncate">Aperçu de l'annonce</p>
        </div>
        <button
          type="button"
          onClick={() => {
            const url = window.location.href;
            const text = `🏠 ${listing.title}\n${url}`;
            if ((navigator as any).share) (navigator as any).share({ title: listing.title, text, url }).catch(() => {});
            else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
          }}
          aria-label="Partager"
          className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-muted text-primary"
        >
          <Share2 className="h-5 w-5" />
        </button>
      </div>

      {images.length > 0 && (
        <div className="relative bg-black">
          <button
            type="button"
            onClick={() => setFsOpen(true)}
            className="block w-full"
            aria-label="Voir en plein écran"
          >
            <img src={images[idx]} alt={listing.title} className="w-full h-[60vh] max-h-[600px] object-contain" />
          </button>
          <button
            type="button"
            onClick={() => setFsOpen(true)}
            aria-label="Plein écran"
            className="absolute top-2 right-2 h-9 w-9 rounded-full bg-white/20 backdrop-blur text-white flex items-center justify-center"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          {images.length > 1 && (
            <>
              <button onClick={() => setIdx((idx - 1 + images.length) % images.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white/20 backdrop-blur text-white flex items-center justify-center">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button onClick={() => setIdx((idx + 1) % images.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white/20 backdrop-blur text-white flex items-center justify-center">
                <ChevronRight className="h-5 w-5" />
              </button>
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/60 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg">
                {idx + 1}/{images.length}
              </div>
            </>
          )}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar p-2 bg-black/90">
            {images.map((img, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIdx(i)}
                className={`shrink-0 h-14 w-14 rounded-md overflow-hidden border-2 transition ${i === idx ? 'border-primary' : 'border-transparent opacity-70'}`}
                aria-label={`Photo ${i + 1}`}
              >
                <img src={img} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      <FullscreenGallery
        images={images}
        initialIndex={idx}
        open={fsOpen}
        onClose={() => setFsOpen(false)}
        alt={listing.title}
      />

      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
            {owner?.avatar_url ? <img src={owner.avatar_url} className="h-full w-full object-cover" /> : <Users className="h-5 w-5 text-primary" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{agentName}</p>
            {group && <p className="text-[11px] text-muted-foreground truncate">dans « {group.name} »</p>}
          </div>
        </div>

        <h1 className="text-lg font-bold text-foreground">{listing.title}</h1>
        <p className="text-lg font-bold text-primary">{listing.price}</p><p className="text-sm text-muted-foreground">{listing.cities?.name}</p>
        <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">{listing.description}</p>

        <div className="flex flex-col gap-2 pt-2">
          {user && <Button variant="outline" disabled={toggleFavorite.isPending} onClick={() => toggleFavorite.mutate({listingId: listing.id, userId: user.id}, {onError: () => toast.error("Impossible de modifier les favoris.")})}>{favorite ? "Retirer des favoris" : "Ajouter aux favoris"}</Button>}
          <ListingContactButtons phone={owner?.phone} message={waMessage} />
          {zwandakoHref && (
            <a href={zwandakoHref} target="_blank" rel="noopener noreferrer"
              className="w-full rounded-full bg-primary text-primary-foreground font-semibold py-2.5 flex items-center justify-center gap-2">
              <ExternalLink className="h-4 w-4" /> Voir sur Zwandako
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              const url = window.location.href;
              const text = `🏠 ${listing.title}\n${url}`;
              if ((navigator as any).share) (navigator as any).share({ title: listing.title, text, url }).catch(() => {});
              else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
            }}
            className="w-full rounded-full bg-foreground text-background font-semibold py-2.5 flex items-center justify-center gap-2"
          >
            <Share2 className="h-4 w-4" /> Partager cette annonce
          </button>
          {group && (
            <Link to={`/group/${group.id}#listing-${listing.id}`}
              className="w-full rounded-full bg-muted text-foreground font-semibold py-2.5 flex items-center justify-center gap-2">
              Ouvrir dans le groupe
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
