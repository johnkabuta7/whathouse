import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks=vi.hoisted(()=>({insert:vi.fn(),upsert:vi.fn(),select:vi.fn(),from:vi.fn(),invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:mocks.from,functions:{invoke:mocks.invoke}}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'author'}})}));
import { useCreateMultiGroupListing, useCreateListing } from './use-data';
describe('publication locale multi-groupes',()=>{
 it('enregistre les groupes ensemble, avec une même référence, sans contacter Zwandako',async()=>{
  mocks.from.mockReturnValue({insert:mocks.insert,upsert:mocks.upsert});mocks.upsert.mockReturnValue({select:mocks.select});mocks.select.mockResolvedValue({data:[{id:'one',group_id:'g1'},{id:'two',group_id:'g2'}],error:null});
  const client=new QueryClient({defaultOptions:{mutations:{retry:false}}});
  const {result}=renderHook(()=>useCreateMultiGroupListing(),{wrapper:({children})=><QueryClientProvider client={client}>{children}</QueryClientProvider>});
  await act(async()=>{await result.current.mutateAsync({group_ids:['g1','g2','g1'],user_id:'author',title:'Maison',description:'Description',price:'500 $',city_id:'city',images:['photo']});});
  const rows=mocks.upsert.mock.calls[0][0];expect(rows).toHaveLength(2);expect(rows[0].publication_id).toBe(rows[1].publication_id);expect(rows[0].price).toBe('500 $');expect(mocks.invoke).not.toHaveBeenCalled();
 });
 it('partage une ancienne annonce sans exiger des champs ajoutés ensuite',async()=>{
  mocks.from.mockReturnValue({insert:mocks.insert});mocks.insert.mockReturnValue({select:()=>({single:async()=>({data:{id:'old-copy'},error:null})})});
  const client=new QueryClient();const {result}=renderHook(()=>useCreateListing(),{wrapper:({children})=><QueryClientProvider client={client}>{children}</QueryClientProvider>});
  await act(async()=>{await result.current.mutateAsync({group_id:'target',user_id:'author',title:'Ancienne annonce',description:'Texte',images:['photo'],sharing:true});});
  expect(mocks.insert).toHaveBeenLastCalledWith(expect.objectContaining({publication_id:null,title:'Ancienne annonce'}));
  expect(mocks.invoke).not.toHaveBeenCalled();
 });
 it('garde la référence de publication lors du partage',async()=>{
  mocks.from.mockReturnValue({insert:mocks.insert});mocks.insert.mockReturnValue({select:()=>({single:async()=>({data:{id:'copy'},error:null})})});
  const client=new QueryClient();const {result}=renderHook(()=>useCreateListing(),{wrapper:({children})=><QueryClientProvider client={client}>{children}</QueryClientProvider>});
  await act(async()=>{await result.current.mutateAsync({group_id:'target',user_id:'author',title:'Maison',description:'Texte',images:['photo'],city_id:'city',price:'500 $',publication_id:'reference',sharing:true});});
  expect(mocks.insert).toHaveBeenLastCalledWith(expect.objectContaining({publication_id:'reference'}));
 });
});
