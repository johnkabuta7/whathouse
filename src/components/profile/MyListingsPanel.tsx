import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, ChevronRight, Edit2, Eye, FileText, Heart, ImagePlus, MessageSquare, Save, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useAllDrafts, deleteDraft } from '@/hooks/use-drafts';
import { useDeleteListing, useMyFavorites, useMyListings, useUpdateListing, uploadListingImage, useCities } from '@/hooks/use-data';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

type SubTab = 'publications' | 'favoris' | 'brouillons';
const SUBS: SubTab[] = ['publications', 'favoris', 'brouillons'];

/** « Mes annonces » : publications (modifier / supprimer), favoris et brouillons. */
export function MyListingsPanel() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: myListings } = useMyListings();
  const { data: myFavorites } = useMyFavorites();
  const drafts = useAllDrafts();
  const deleteListing = useDeleteListing();
  const updateListing = useUpdateListing();
  const vue = searchParams.get('vue') as SubTab | null;
  const [listingSubTab, setListingSubTab] = useState<SubTab>(vue && SUBS.includes(vue) ? vue : 'publications');
  useEffect(() => { if (vue && SUBS.includes(vue)) setListingSubTab(vue); }, [vue]);
  const [editingListing, setEditingListing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCity, setEditCity] = useState('');
  const { data: cities } = useCities();
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editUploading, setEditUploading] = useState(false);

  const handleDelete = (id: string) => {
    if (!confirm('Supprimer définitivement cette annonce ?')) return;
    deleteListing.mutate(id, { onSuccess: () => toast({ title: 'Annonce supprimée' }) });
  };

  const startEdit = (l: any) => {
    setEditingListing(l.id);
    setEditTitle(l.title);
    setEditDesc(l.description || '');
    setEditPrice(l.price || '');
    setEditCity(l.city_id || '');
    setEditImages(Array.isArray(l.images) ? [...l.images] : []);
  };

  const handleEditAddImages = async (files: FileList | null) => {
    if (!files || !user) return;
    setEditUploading(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        if (!f.type.startsWith('image/')) continue;
        urls.push(await uploadListingImage(f, user.id));
      }
      setEditImages(p => [...p, ...urls]);
    } catch (err: any) {
      toast({ title: 'Erreur upload', description: err?.message || "Impossible d'ajouter les images", variant: 'destructive' });
    } finally {
      setEditUploading(false);
    }
  };

  const removeEditImage = (i: number) => setEditImages(p => p.filter((_, idx) => idx !== i));

  const saveEdit = () => {
    if (!editingListing) return;
    updateListing.mutate({ id: editingListing, title: editTitle, description: editDesc, images: editImages, price: editPrice, city_id: editCity || null }, {
      onSuccess: () => { toast({ title: 'Annonce modifiée !' }); setEditingListing(null); },
      onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
    });
  };

  return (
    <>
            {/* Sub-tabs: underline 1/4 width centered */}
            <div className="flex mb-3 relative">
              <button onClick={() => setListingSubTab('publications')}
                className={`flex-1 py-2 text-xs font-semibold text-center transition relative ${listingSubTab === 'publications' ? 'text-primary' : 'text-muted-foreground'}`}>
                Publications
                {listingSubTab === 'publications' && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-1/4 bg-primary rounded-full" />}
              </button>
              <button onClick={() => setListingSubTab('favoris')}
                className={`flex-1 py-2 text-xs font-semibold text-center transition flex items-center justify-center gap-1 relative ${listingSubTab === 'favoris' ? 'text-primary' : 'text-muted-foreground'}`}>
                <Bookmark className="h-3 w-3" />Favoris
                {listingSubTab === 'favoris' && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-1/4 bg-primary rounded-full" />}
              </button>
              <button onClick={() => setListingSubTab('brouillons')}
                className={`flex-1 py-2 text-xs font-semibold text-center transition flex items-center justify-center gap-1 relative ${listingSubTab === 'brouillons' ? 'text-primary' : 'text-muted-foreground'}`}>
                <FileText className="h-3 w-3" />Brouillons
                {drafts.length > 0 && (
                  <span className="ml-1 h-4 min-w-[16px] rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground inline-flex items-center justify-center px-1">{drafts.length}</span>
                )}
                {listingSubTab === 'brouillons' && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-1/4 bg-primary rounded-full" />}
              </button>
            </div>

            {listingSubTab === 'publications' ? (
              (!myListings || myListings.length === 0) ? (
                <div className="text-center py-8">
                  <MessageSquare className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Aucune annonce publiée</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {myListings.map(l => (
                    <div key={l.id}>
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-card shadow-sm border border-border">
                        {l.images?.[0] ? (
                          <img src={l.images[0]} className="h-14 w-14 rounded-lg object-cover shrink-0" />
                        ) : (
                          <div className="h-14 w-14 rounded-lg bg-muted flex items-center justify-center shrink-0"><Eye className="h-5 w-5 text-muted-foreground" /></div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{l.title}</p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-[10px] text-muted-foreground">{new Date(l.created_at).toLocaleDateString('fr-FR')}</span>
                            <span className="flex items-center gap-0.5 text-[10px] text-destructive"><Heart className="h-3 w-3 fill-current" />{l.like_count || 0}</span>
                            {(l as any).shared_in_groups > 1 && (
                              <span className="text-[10px] font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">
                                {(l as any).shared_in_groups} groupes
                              </span>
                            )}
                          </div>
                        </div>
                        <button onClick={() => startEdit(l)} className="p-2 text-primary/60 hover:text-primary transition">
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(l.id)} className="p-2 text-destructive/60 hover:text-destructive transition">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {editingListing === l.id && (
                        <div className="mt-1 p-3 rounded-xl bg-muted/50 border border-border space-y-2">
                          <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Titre" className="rounded-full text-sm h-9" />
                          <Textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Description" className="rounded-xl text-sm resize-y min-h-[200px]" rows={10} />

                          <Input aria-label="Prix de l’annonce" value={editPrice} onChange={e => setEditPrice(e.target.value)} placeholder="Prix" />
                          <Select value={editCity} onValueChange={setEditCity}><SelectTrigger aria-label="Ville de l’annonce"><SelectValue placeholder="Ville" /></SelectTrigger><SelectContent>{(cities || []).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
                          {/* Photos */}
                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold text-muted-foreground">Photos ({editImages.length})</p>
                            <div className="flex gap-2 flex-wrap items-center">
                              {editImages.map((src, i) => (
                                <div key={i} className="relative h-16 w-16 rounded-lg overflow-hidden border border-border shrink-0">
                                  <img src={src} className="h-full w-full object-cover" />
                                  <button type="button" onClick={() => removeEditImage(i)} aria-label="Supprimer la photo"
                                    className="absolute top-0 right-0 bg-foreground/70 text-background rounded-full p-0.5">
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                              <label className="cursor-pointer h-16 w-16 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 flex items-center justify-center text-primary shrink-0">
                                <input type="file" accept="image/*" multiple className="hidden" onChange={e => handleEditAddImages(e.target.files)} />
                                {editUploading ? (
                                  <div className="h-4 w-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                                ) : (
                                  <ImagePlus className="h-5 w-5" />
                                )}
                              </label>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <Button onClick={saveEdit} size="sm" className="flex-1 rounded-full bg-primary text-primary-foreground" disabled={updateListing.isPending || editUploading}>
                              <Save className="h-3.5 w-3.5 mr-1" />Sauvegarder
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setEditingListing(null)} className="rounded-full">Annuler</Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : listingSubTab === 'favoris' ? (
              /* Favoris tab */
              (!myFavorites || myFavorites.length === 0) ? (
                <div className="text-center py-8">
                  <Bookmark className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Aucun favori</p>
                  <p className="text-xs text-muted-foreground mt-1">Ajoutez des annonces en favoris depuis les groupes</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {myFavorites.map((l: any) => (
                    <div key={l.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-card shadow-sm border border-border">
                      {l.images?.[0] ? (
                        <img src={l.images[0]} className="h-14 w-14 rounded-lg object-cover shrink-0" />
                      ) : (
                        <div className="h-14 w-14 rounded-lg bg-muted flex items-center justify-center shrink-0"><Eye className="h-5 w-5 text-muted-foreground" /></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{l.title}</p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{l.description?.slice(0, 50) || ''}</p>
                      </div>
                      <Bookmark className="h-4 w-4 text-primary fill-current shrink-0" />
                    </div>
                  ))}
                </div>
              )
            ) : (
              /* Brouillons tab — anciennement page dédiée /drafts */
              drafts.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Aucun brouillon</p>
                  <p className="text-xs text-muted-foreground mt-1">Vos annonces non publiées apparaîtront ici.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {drafts.map(d => (
                    <div key={d.group_id} className="bg-card border border-border rounded-xl overflow-hidden">
                      <button
                        onClick={() => navigate(`/group/${d.group_id}?draft=1`)}
                        className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-muted/50 transition"
                      >
                        {d.image_previews[0] ? (
                          <img src={d.image_previews[0]} className="h-12 w-12 rounded-lg object-cover shrink-0" />
                        ) : (
                          <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <FileText className="h-5 w-5 text-primary" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{d.title || 'Sans titre'}</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {new Date(d.updated_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </button>
                      <div className="px-3 pb-2 flex justify-end">
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteDraft(d.group_id); toast({ title: 'Brouillon supprimé' }); }}
                          className="flex items-center gap-1 text-[11px] font-medium text-destructive px-2 py-1 rounded-full hover:bg-destructive/10 transition"
                        >
                          <Trash2 className="h-3 w-3" /> Supprimer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
    </>
  );
}
