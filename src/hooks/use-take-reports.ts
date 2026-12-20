import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type ReportSource = 'lead' | 'listing';
export type TakeReport = {
  id: string;
  source: ReportSource;
  ref_id: string;
  title: string | null;
  outcome: 'en_cours' | 'visite' | 'conclu' | 'sans_suite';
  content: string;
  updated_at: string;
};

export const OUTCOMES: { value: TakeReport['outcome']; label: string }[] = [
  { value: 'en_cours', label: 'En cours' },
  { value: 'visite', label: 'Visite faite' },
  { value: 'conclu', label: 'Affaire conclue' },
  { value: 'sans_suite', label: 'Sans suite' },
];

const table = () => (supabase as any).from('take_reports');

/** Les rapports de l'agent connecté, rangés par « source:référence ». */
export function useTakeReports() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['take_reports', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Record<string, TakeReport>> => {
      const { data, error } = await table().select('*').order('updated_at', { ascending: false }).order('id').limit(1000);
      if (error) throw error;
      const map: Record<string, TakeReport> = {};
      (data || []).forEach((r: TakeReport) => { map[`${r.source}:${r.ref_id}`] = r; });
      return map;
    },
  });
}

export function useSaveTakeReport() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (r: { source: ReportSource; ref_id: string; title?: string | null; outcome: TakeReport['outcome']; content: string }) => {
      if (!user) throw new Error('Connexion requise.');
      const { error } = await table().upsert(
        { ...r, user_id: user.id, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,source,ref_id' },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['take_reports'] }),
  });
}
