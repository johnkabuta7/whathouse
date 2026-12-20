import { Link } from 'react-router-dom';
import { ArrowRight, Play, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSiteBlocks, blocksOf, heroOf } from '@/hooks/use-site-blocks';
import { HeroCards } from '@/components/home/HomeDesktop';
import { ZwandakoPropertyDialog } from '@/components/home/ZwandakoPropertyDialog';
import { useOnlineContacts } from '@/pages/Index';
import heroAsset from '@/assets/home-hero.jpg.asset.json';
import { useState } from 'react';

/** Colonne 2 — la grande bannière de l'accueil, sur toute la largeur. */
export function HomeBanner() {
  const { user } = useAuth();
  const { data: contacts } = useOnlineContacts();
  const { blocks, data, isError, fetchStatus } = useSiteBlocks();
  // Tant que la disposition de l'administrateur charge, aucune carte sur la bannière : pas de doublon passager.
  const layoutReady = data !== undefined || isError || fetchStatus === 'paused';
  const [openProperty, setOpenProperty] = useState<any>(null);
  const hero = heroOf(blocks, 'home_hero');
  const placed = new Set([...blocksOf(blocks, 'home_col3'), ...blocksOf(blocks, 'home_col4')].map(b => b.type as string));

  return (
    <section className="relative h-[340px] short:h-[200px] overflow-hidden">
      <img src={hero.config?.image_url || heroAsset.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/75 to-transparent w-[62%]" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent" />
      <div className="relative mx-auto max-w-[1680px] h-full px-6 xl:px-9">
        <div className="pl-6 xl:pl-12 pt-8 short:pt-4 max-w-[640px]">
          <h1 className="text-[64px] short:text-[42px] leading-[1.05] font-extrabold tracking-tight text-navy dark:text-foreground">{hero.title}</h1>
          <p className="mt-2 short:mt-1 text-[34px] short:text-[24px] leading-[1.2] font-bold text-navy dark:text-foreground">
            {hero.config?.tagline} <span className="text-primary">{hero.config?.highlight}</span>
          </p>
          {hero.config?.text && (
            <p className="short:hidden mt-3 text-[17px] leading-snug text-navy/90 dark:text-foreground/80">{hero.config.text}</p>
          )}
          <div className="mt-5 short:mt-3 flex items-center gap-7 short:gap-4">
            <Link to="/create-group" className="h-12 short:h-10 px-6 rounded-xl bg-primary text-primary-foreground text-[15px] font-semibold flex items-center gap-3 shadow-lg hover:opacity-90 transition">
              <Users className="h-5 w-5" />Créer un groupe<ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/onboarding" className="h-12 short:h-10 px-6 rounded-xl bg-card text-navy dark:text-foreground text-[15px] font-semibold flex items-center gap-3 shadow-lg hover:bg-muted transition">
              <Play className="h-4 w-4 fill-current" />Découvrir la plateforme
            </Link>
          </div>
        </div>
        <HeroCards signedIn={!!user} contacts={contacts || []} shown={t => layoutReady && !placed.has(t)} onOpenProperty={setOpenProperty} />
      </div>
      <ZwandakoPropertyDialog property={openProperty} onClose={() => setOpenProperty(null)} />
    </section>
  );
}
