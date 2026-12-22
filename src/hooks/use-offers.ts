import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { validateOffer } from '@/lib/publication';
export type Offer = { id: string; user_id: string; title: string; description: string; city_id: string; price: string; created_at: string; cities?: { name: string } };
export function useOfferMarks() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['offer_marks', user?.id], staleTime: 0, enabled: !!user, queryFn: async () => {
    const read = async (table: 'offer_favorites' | 'offer_takes') => {
      const ids: string[] = []; let offset=0;
      while (true) { const { data, error }=await supabase.from(table).select('offer_id').eq('user_id',user!.id).order('offer_id').range(offset,offset+499); if(error) throw error; if(!data.length) break; ids.push(...data.map(r=>r.offer_id)); offset+=data.length; }
      return ids;
    };
    const [favorites,takes]=await Promise.all([read('offer_favorites'),read('offer_takes')]); return { favorites,takes };
  }});
}
export function useOffers(tab: string, search: string, city: string, page: number, ids: string[]) {
  const { user } = useAuth();
  return useQuery({ queryKey: ['offers', user?.id,tab,search,city,page,ids.join(',')], staleTime: 0, enabled: !!user, queryFn: async () => {
    if ((tab==='favorites' || tab==='taken') && !ids.length) return { items: [] as Offer[], count: 0 };
    let q=supabase.from('offers').select('*,cities(name)',{count:'exact'});
    if(tab==='mine') q=q.eq('user_id',user!.id);
    if(tab==='favorites'||tab==='taken') q=q.in('id',ids);
    if(city) q=q.eq('city_id',city);
    if(search.trim()) q=q.ilike('title',`%${search.trim()}%`);
    const {data,error,count}=await q.order('created_at',{ascending:false}).order('id').range(page*24,page*24+23);
    if(error) throw error; return {items:(data||[]) as Offer[],count:count||0};
  }});
}
export function useOffer(id?: string) {
  return useQuery({queryKey:['offer',id],staleTime:0,enabled:!!id,queryFn:async()=>{const {data,error}=await supabase.from('offers').select('*,cities(name)').eq('id',id!).maybeSingle();if(error)throw error;return data as Offer|null;}});
}
export function useOfferAuthor(id?: string) {
  return useQuery({queryKey:['offer_author',id],staleTime:0,enabled:!!id,queryFn:async()=>{const {data,error}=await supabase.rpc('offer_author_contact',{_offer_id:id!});if(error)throw error;return data?.[0]||null;}});
}
export function useOfferAction() {
 const {user}=useAuth();const qc=useQueryClient();
 return useMutation({mutationFn:async(input:{action:'favorite'|'unfavorite'|'take'|'delete'|'save';id?:string;value?:{title:string;description:string;city_id:string;price:string}})=>{
  if(!user)throw new Error('Connexion requise.');
  if(input.action==='save'){validateOffer(input.value!);const values={...input.value!,title:input.value!.title.trim(),description:input.value!.description.trim(),price:input.value!.price.trim()}; const {data,error}=input.id?await supabase.from('offers').update(values).eq('id',input.id).select('id').single():await supabase.from('offers').insert({...values,user_id:user.id}).select('id').single();if(error)throw error;return data;}
  if(input.action==='delete'){const {error}=await supabase.from('offers').delete().eq('id',input.id!);if(error)throw error;return;}
  const table=input.action==='take'?'offer_takes':'offer_favorites';
  const {error}=input.action==='unfavorite'?await supabase.from(table).delete().eq('offer_id',input.id!).eq('user_id',user.id):await supabase.from(table).upsert({offer_id:input.id!,user_id:user.id},{onConflict:'user_id,offer_id',ignoreDuplicates:true});if(error)throw error;
 },onSuccess:()=>{for(const key of ['offers','offer','offer_marks'])qc.invalidateQueries({queryKey:[key]});}});
}
