import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useIsFavorite, useToggleFavorite } from '@/hooks/use-data';
import { Bookmark, Building2 } from 'lucide-react';
import { toast } from 'sonner';
function Favorite({ id }: { id:string }) {
 const { user }=useAuth();const {data:on}=useIsFavorite(id);const toggle=useToggleFavorite();
 if(!user)return null;
 return <button aria-label={on?'Retirer des favoris':'Ajouter aux favoris'} className="p-2 text-primary" disabled={toggle.isPending} onClick={()=>toggle.mutate({listingId:id,userId:user.id},{onError:()=>toast.error('Impossible de modifier les favoris.')})}><Bookmark className="h-4 w-4" fill={on?'currentColor':'none'} /></button>;
}
export function WhathouseListings(){
 const {user}=useAuth();
 const {data,isLoading,isError}=useQuery({queryKey:['home_whathouse',user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await supabase.from('listings').select('id,title,images,price,publication_id,city_id,cities(name)').is('wp_post_id',null).order('created_at',{ascending:false}).order('id').limit(60);if(error)throw error;const seen=new Set<string>();return (data||[]).filter(l=>{const key=l.publication_id||l.id;if(seen.has(key))return false;seen.add(key);return true;}).slice(0,12);}});
 if(!user)return <section className="p-4 rounded-xl bg-card border border-border"><h2 className="font-bold">Annonces WhatHouse</h2><p className="text-sm text-muted-foreground mt-2"><Link to="/login" className="text-primary">Connectez-vous</Link> pour voir les annonces de vos groupes.</p></section>;
 return <section className="p-4 rounded-xl bg-card border border-border"><h2 className="font-bold flex items-center gap-2 mb-3"><Building2 className="h-5 w-5 text-primary"/>Annonces WhatHouse</h2>{isLoading?<p role="status">Chargement des annonces…</p>:isError?<p className="text-destructive">Impossible de charger les annonces.</p>:!data?.length?<p className="text-sm text-muted-foreground">Les nouvelles annonces de vos groupes apparaîtront ici.</p>:<div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3">{data.map(l=><article key={l.id} className="border border-border bg-card min-w-0"><Link to={`/listing/${l.id}`} className="block">{l.images?.[0]&&<img src={l.images[0]} alt={l.title} className="w-full h-32 object-cover" loading="lazy"/>}<div className="p-3"><h3 className="font-semibold line-clamp-2">{l.title}</h3><p className="text-sm text-primary font-bold">{l.price}</p><p className="text-xs text-muted-foreground">{l.cities?.name}</p></div></Link><div className="flex justify-end"><Favorite id={l.id}/></div></article>)}</div>}</section>;
}
