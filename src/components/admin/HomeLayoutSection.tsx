import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowLeftRight, ArrowUp, ImagePlus, Loader2, Plus, Save, Trash2, Undo2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { uploadBannerImage } from '@/hooks/use-data';
import {
  ACTION_BLOCKS, BLOCK_TYPES, DEFAULT_BLOCKS, blocksOf, useAllSiteBlocks, useDeleteSiteBlock, useSaveSiteBlock,
  type BlockType, type SiteBlock, type Zone,
} from '@/hooks/use-site-blocks';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import homeHero from '@/assets/home-hero.jpg.asset.json';
import dashHero from '@/assets/dashboard-hero.jpg.asset.json';

const card = 'bg-card rounded-xl border border-border/60 shadow-sm';
const input = 'w-full h-10 rounded-lg bg-card border border-border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30';
const label = 'block text-xs font-semibold text-muted-foreground mb-1';
const fail = (e: any) => toast({ title: 'Erreur', description: e?.message || 'Action impossible', variant: 'destructive' });
const typeMeta = (t: BlockType) => BLOCK_TYPES.find(x => x.type === t);

function ImageField({ value, fallback, onChange }: { value?: string; fallback?: string; onChange: (url: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { onChange(await uploadBannerImage(file)); } catch (err) { fail(err); } finally { setBusy(false); }
  };
  const shown = value || fallback;
  return (
    <div className="flex items-center gap-3">
      <span className="h-16 w-28 rounded-lg bg-muted overflow-hidden shrink-0 border border-border">
        {shown && <img src={shown} alt="" className="h-full w-full object-cover" />}
      </span>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="h-9 px-3 rounded-lg border border-border text-xs font-semibold text-foreground flex items-center gap-1.5 hover:bg-muted disabled:opacity-50">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}{shown ? "Changer l'image" : 'Choisir une image'}
      </button>
      {value && (
        <button type="button" onClick={() => onChange('')} className="h-9 px-3 rounded-lg text-xs font-semibold text-muted-foreground flex items-center gap-1.5 hover:bg-muted">
          <Undo2 className="h-3.5 w-3.5" />{fallback ? "Image d'origine" : 'Retirer'}
        </button>
      )}
    </div>
  );
}

/* ---------- Bannières ---------- */
function HeroEditor({ zone, heading, block, fallbackImage, fields }: {
  zone: 'home_hero' | 'dashboard_hero';
  heading: string;
  block?: SiteBlock;
  fallbackImage: string;
  fields: { key: string; label: string; long?: boolean }[];
}) {
  const base = block || DEFAULT_BLOCKS.find(b => b.zone === zone)!;
  const save = useSaveSiteBlock();
  const [title, setTitle] = useState(base.title);
  const [config, setConfig] = useState<Record<string, any>>(base.config || {});
  useEffect(() => { setTitle(base.title); setConfig(base.config || {}); }, [block?.id, block?.title, JSON.stringify(block?.config)]);
  const dirty = title !== base.title || JSON.stringify(config) !== JSON.stringify(base.config || {});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(
      block ? { id: block.id, title: title.trim(), config } : { zone, type: 'hero', title: title.trim(), config, sort_order: 0, active: true },
      { onSuccess: () => toast({ title: 'Bannière mise à jour' }), onError: fail },
    );
  };

  return (
    <form onSubmit={submit} className={cn(card, 'p-4 lg:p-5 space-y-3')}>
      <h2 className="text-base font-bold text-foreground">{heading}</h2>
      <div>
        <label className={label} htmlFor={`${zone}-title`}>Titre</label>
        <input id={`${zone}-title`} value={title} onChange={e => setTitle(e.target.value)} maxLength={80} className={input} />
      </div>
      {fields.map(f => (
        <div key={f.key}>
          <label className={label} htmlFor={`${zone}-${f.key}`}>{f.label}</label>
          {f.long
            ? <textarea id={`${zone}-${f.key}`} value={config[f.key] || ''} onChange={e => setConfig(c => ({ ...c, [f.key]: e.target.value }))} maxLength={300} rows={3} className={cn(input, 'h-auto py-2 resize-y')} />
            : <input id={`${zone}-${f.key}`} value={config[f.key] || ''} onChange={e => setConfig(c => ({ ...c, [f.key]: e.target.value }))} maxLength={120} className={input} />}
        </div>
      ))}
      <div>
        <span className={label}>Image</span>
        <ImageField value={config.image_url} fallback={fallbackImage} onChange={url => setConfig(c => ({ ...c, image_url: url }))} />
      </div>
      <button type="submit" disabled={!dirty || !title.trim() || save.isPending} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40">
        <Save className="h-4 w-4" />Enregistrer la bannière
      </button>
    </form>
  );
}

/* ---------- Un élément d'une colonne ---------- */
function GroupPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const { data: groups, isLoading } = useQuery({
    queryKey: ['admin_groups_picker'],
    queryFn: async () => {
      const { data, error } = await supabase.from('groups').select('id, name').order('name').order('id');
      if (error) throw error;
      return data || [];
    },
  });
  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
  if (!groups?.length) return <p className="text-xs text-muted-foreground">Aucun groupe à cocher.</p>;
  return (
    <div className="max-h-52 overflow-y-auto rounded-lg border border-border divide-y divide-border">
      {groups.map(g => {
        const on = selected.includes(g.id);
        return (
          <label key={g.id} className="flex items-center gap-2.5 px-3 py-2 text-sm text-foreground cursor-pointer hover:bg-muted/50">
            <Checkbox checked={on} onCheckedChange={v => onChange(v ? [...selected, g.id] : selected.filter(id => id !== g.id))} />
            <span className="truncate">{g.name}</span>
          </label>
        );
      })}
    </div>
  );
}

function BlockRow({ b, index, count, otherLabel, onMove, onSwitchColumn }: {
  b: SiteBlock; index: number; count: number; otherLabel: string;
  onMove: (dir: -1 | 1) => void; onSwitchColumn: () => void;
}) {
  const save = useSaveSiteBlock();
  const del = useDeleteSiteBlock();
  const meta = typeMeta(b.type);
  const [title, setTitle] = useState(b.title);
  const [config, setConfig] = useState<Record<string, any>>(b.config || {});
  useEffect(() => { setTitle(b.title); setConfig(b.config || {}); }, [b.title, JSON.stringify(b.config)]);
  const dirty = title !== b.title || JSON.stringify(config) !== JSON.stringify(b.config || {});
  const set = (key: string, value: any) => setConfig(c => ({ ...c, [key]: value }));
  const hasTitle = b.type !== 'vedette' && b.type !== 'slider' && b.type !== 'confiance';
  const action = ACTION_BLOCKS[b.type];
  const icon = 'h-8 w-8 rounded-lg flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-30';

  return (
    <li className={cn('p-3 lg:p-4 space-y-3', !b.active && 'bg-muted/40')}>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
          <Checkbox
            checked={b.active}
            aria-label={`Afficher ${meta?.label || b.type}`}
            onCheckedChange={v => save.mutate({ id: b.id, active: !!v }, { onSuccess: () => toast({ title: v ? 'Élément affiché' : 'Élément masqué' }), onError: fail })}
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground truncate">{meta?.label || b.type}</span>
            <span className="block text-[11px] text-muted-foreground truncate">{b.active ? "Affiché sur l'accueil" : 'Masqué'}</span>
          </span>
        </label>
        <button type="button" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Monter" title="Monter" className={icon}><ArrowUp className="h-4 w-4" /></button>
        <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} aria-label="Descendre" title="Descendre" className={icon}><ArrowDown className="h-4 w-4" /></button>
        <button type="button" onClick={onSwitchColumn} aria-label={`Déplacer vers ${otherLabel}`} title={`Déplacer vers ${otherLabel}`} className={icon}><ArrowLeftRight className="h-4 w-4" /></button>
        <button
          type="button" aria-label="Supprimer l'élément" title="Supprimer"
          onClick={() => { if (confirm(`Supprimer « ${meta?.label || b.type} » de l'accueil ?`)) del.mutate(b.id, { onSuccess: () => toast({ title: 'Élément supprimé' }), onError: fail }); }}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-destructive hover:bg-destructive/10"
        ><Trash2 className="h-4 w-4" /></button>
      </div>

      {hasTitle && (
        <div>
          <label className={label} htmlFor={`t-${b.id}`}>Titre affiché</label>
          <input id={`t-${b.id}`} value={title} onChange={e => setTitle(e.target.value)} maxLength={80} className={input} />
        </div>
      )}
      {action && (
        <div>
          <label className={label} htmlFor={`s-${b.id}`}>Sous-titre</label>
          <input id={`s-${b.id}`} value={config.text ?? ''} onChange={e => set('text', e.target.value)} maxLength={80} placeholder={action.text} className={input} />
        </div>
      )}
      {b.type === 'groupes_choisis' && (
        <div>
          <span className={label}>Groupes à afficher ({(config.group_ids || []).length} coché{(config.group_ids || []).length > 1 ? 's' : ''})</span>
          <GroupPicker selected={Array.isArray(config.group_ids) ? config.group_ids : []} onChange={ids => set('group_ids', ids)} />
        </div>
      )}
      {(b.type === 'image' || b.type === 'annonce') && (
        <>
          {b.type === 'annonce' && (
            <div>
              <label className={label} htmlFor={`x-${b.id}`}>Texte</label>
              <textarea id={`x-${b.id}`} value={config.text || ''} onChange={e => set('text', e.target.value)} maxLength={600} rows={3} className={cn(input, 'h-auto py-2 resize-y')} />
            </div>
          )}
          <div>
            <span className={label}>Image</span>
            <ImageField value={config.image_url} onChange={url => set('image_url', url)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor={`l-${b.id}`}>Lien (https://… ou /page)</label>
              <input id={`l-${b.id}`} value={config.link_url || ''} onChange={e => set('link_url', e.target.value)} maxLength={500} placeholder="https://" className={input} />
            </div>
            {b.type === 'annonce' && (
              <div>
                <label className={label} htmlFor={`b-${b.id}`}>Texte du bouton</label>
                <input id={`b-${b.id}`} value={config.button_label || ''} onChange={e => set('button_label', e.target.value)} maxLength={40} placeholder="En savoir plus" className={input} />
              </div>
            )}
          </div>
        </>
      )}
      {dirty && (
        <button
          type="button" disabled={save.isPending}
          onClick={() => save.mutate({ id: b.id, title: title.trim(), config }, { onSuccess: () => toast({ title: 'Élément enregistré' }), onError: fail })}
          className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
        ><Save className="h-3.5 w-3.5" />Enregistrer</button>
      )}
    </li>
  );
}

/* ---------- Une colonne ---------- */
function ColumnEditor({ zone, heading, hint, otherZone, otherLabel, blocks, otherCount }: {
  zone: Zone; heading: string; hint: string; otherZone: Zone; otherLabel: string; blocks: SiteBlock[]; otherCount: number;
}) {
  const save = useSaveSiteBlock();
  const [type, setType] = useState<BlockType>('image');

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    try {
      await Promise.all(next.map((b, i) => (b.sort_order === i ? null : save.mutateAsync({ id: b.id, sort_order: i }))));
    } catch (e) { fail(e); }
  };

  const add = () => {
    const meta = typeMeta(type)!;
    save.mutate(
      { zone, type, title: meta.defaultTitle, config: {}, sort_order: blocks.reduce((m, b) => Math.max(m, b.sort_order + 1), 0), active: true },
      { onSuccess: () => toast({ title: `« ${meta.label} » ajouté à ${heading}` }), onError: fail },
    );
  };

  return (
    <section className={cn(card, 'overflow-hidden')}>
      <div className="p-4 lg:p-5 border-b border-border">
        <h2 className="text-base font-bold text-foreground">{heading}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
      </div>
      {blocks.length === 0
        ? <p className="p-5 text-sm text-muted-foreground">Cette colonne est vide. Ajoutez un élément ci-dessous.</p>
        : (
          <ul className="divide-y divide-border">
            {blocks.map((b, i) => (
              <BlockRow
                key={b.id} b={b} index={i} count={blocks.length} otherLabel={otherLabel}
                onMove={dir => move(i, dir)}
                onSwitchColumn={() => save.mutate({ id: b.id, zone: otherZone, sort_order: otherCount }, { onSuccess: () => toast({ title: `Déplacé vers ${otherLabel}` }), onError: fail })}
              />
            ))}
          </ul>
        )}
      <div className="p-4 lg:p-5 border-t border-border bg-muted/30 flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[200px]">
          <span className={label}>Ajouter un élément</span>
          <Select value={type} onValueChange={v => setType(v as BlockType)}>
            <SelectTrigger aria-label={`Élément à ajouter à ${heading}`} className="h-10 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              {BLOCK_TYPES.map(t => <SelectItem key={t.type} value={t.type}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="mt-1 text-[11px] text-muted-foreground">{typeMeta(type)?.hint}</p>
        </div>
        <button type="button" onClick={add} disabled={save.isPending} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40 mb-[22px]">
          <Plus className="h-4 w-4" />Ajouter
        </button>
      </div>
    </section>
  );
}

/** Administration : bannières et contenu des colonnes 4 et 5 de l'accueil (la colonne 3 est le menu). */
export function HomeLayoutSection() {
  const { data, isLoading, isError } = useAllSiteBlocks();
  if (isError) return <p className="text-sm text-destructive">La disposition de l'accueil n'a pas pu être chargée. Vérifiez votre connexion puis réessayez.</p>;
  if (isLoading || !data) return <div className="py-10 text-center"><Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" /></div>;
  const col3 = blocksOf(data, 'home_col3');
  const col4 = blocksOf(data, 'home_col4');
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground max-w-3xl">
        Cochez ce qui doit s'afficher sur l'accueil (grand écran), changez l'ordre avec les flèches et déplacez un élément d'une colonne à l'autre.
        La colonne 1 est la barre du haut, la colonne 2 la bannière et la colonne 3 le menu de navigation.
        Les images du slider se gèrent dans « Slider d'accueil ».
      </p>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <ColumnEditor zone="home_col3" heading="Colonne 4" hint="Grande colonne du milieu, entre le menu et la colonne de droite." otherZone="home_col4" otherLabel="Colonne 5" blocks={col3} otherCount={col4.reduce((m, b) => Math.max(m, b.sort_order + 1), 0)} />
        <ColumnEditor zone="home_col4" heading="Colonne 5" hint="Colonne étroite de droite, toujours visible pendant le défilement." otherZone="home_col3" otherLabel="Colonne 4" blocks={col4} otherCount={col3.reduce((m, b) => Math.max(m, b.sort_order + 1), 0)} />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <HeroEditor
          zone="home_hero" heading="Bannière de l'accueil" block={data.find(b => b.zone === 'home_hero')} fallbackImage={homeHero.url}
          fields={[{ key: 'tagline', label: "Phrase d'accroche" }, { key: 'highlight', label: 'Fin de la phrase (en couleur)' }, { key: 'text', label: 'Description', long: true }]}
        />
        <HeroEditor
          zone="dashboard_hero" heading="Bannière du tableau de bord" block={data.find(b => b.zone === 'dashboard_hero')} fallbackImage={dashHero.url}
          fields={[{ key: 'text', label: 'Texte', long: true }]}
        />
      </div>
    </div>
  );
}
