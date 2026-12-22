import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
export function useMemberSearch(search: string) {
 const { user }=useAuth();const q=search.trim();
 return useQuery({queryKey:['member_search',user?.id,q],enabled:!!user&&q.length>=2,queryFn:async()=>{const {data,error}=await supabase.rpc('search_member_directory',{_search:q});if(error)throw error;return (data || []).map(p => ({ ...p, phone: undefined as string | undefined }));},staleTime:30000});
}
