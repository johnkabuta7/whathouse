import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type Appointment = {
  id: string;
  user_id: string;
  title: string;
  starts_at: string;
  client_name: string | null;
  client_phone: string | null;
  location: string | null;
  notes: string | null;
  done: boolean;
};
export type AppointmentInput = Omit<Appointment, 'id' | 'user_id' | 'done'> & { id?: string };

const table = () => (supabase as any).from('appointments');

/** Les rendez-vous de l'agent connecté, du plus proche au plus lointain. */
export function useAppointments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['appointments', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Appointment[]> => {
      const { data, error } = await table().select('*').order('starts_at', { ascending: true }).order('id').limit(1000);
      if (error) throw error;
      return data || [];
    },
  });
}

export function useSaveAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: AppointmentInput) => {
      const { error } = id
        ? await table().update({ ...values, updated_at: new Date().toISOString() }).eq('id', id)
        : await table().insert(values);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
  });
}

export function useToggleAppointmentDone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      const { error } = await table().update({ done, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
  });
}

export function useDeleteAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table().delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
  });
}

/** Clé de jour locale (AAAA-MM-JJ) : un rendez-vous se range sous le jour où il a lieu pour l'agent. */
export function dayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
