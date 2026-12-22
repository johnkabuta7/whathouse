import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const m=vi.hoisted(()=>({from:vi.fn(),upsert:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:m.from}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'agent'}})}));
import {useOfferAction} from './use-offers';
describe('favoris et prises dans le compte',()=>{
 for(const action of ['favorite','take'] as const)it(`${action} utilise une écriture sans modifier les droits d’accès`,async()=>{
  m.from.mockReturnValue({upsert:m.upsert});m.upsert.mockResolvedValue({error:null});
  const client=new QueryClient();const {result}=renderHook(()=>useOfferAction(),{wrapper:({children})=><QueryClientProvider client={client}>{children}</QueryClientProvider>});
  await act(async()=>{await result.current.mutateAsync({action,id:'offer'});});
  expect(m.from).toHaveBeenCalledWith(action==='take'?'offer_takes':'offer_favorites');
  expect(m.upsert).toHaveBeenLastCalledWith({user_id:'agent',offer_id:'offer'},{onConflict:'user_id,offer_id',ignoreDuplicates:true});
 });
});
