import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { CalendarPlus, Check, Clock, Loader2, MapPin, Pencil, Trash2, User } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { ListingContactButtons } from '@/components/ListingContactButtons';
import {
  dayKey, useAppointments, useDeleteAppointment, useSaveAppointment, useToggleAppointmentDone, type Appointment,
} from '@/hooks/use-appointments';
import { cn } from '@/lib/utils';

type Draft = { id?: string; title: string; date: string; time: string; client_name: string; client_phone: string; location: string; notes: string };
const emptyDraft = (date: Date): Draft => ({ title: '', date: dayKey(date), time: '09:00', client_name: '', client_phone: '', location: '', notes: '' });

/** Calendrier des rendez-vous : un clic sur une date montre les rendez-vous prévus ce jour-là. */
export function AppointmentsPanel() {
  const { data: appointments, isLoading, isError } = useAppointments();
  const save = useSaveAppointment();
  const toggle = useToggleAppointmentDone();
  const remove = useDeleteAppointment();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Date>(() => new Date());
  const [draft, setDraft] = useState<Draft | null>(null);

  const byDay = useMemo(() => {
    const map: Record<string, Appointment[]> = {};
    (appointments || []).forEach(a => { (map[dayKey(a.starts_at)] ||= []).push(a); });
    return map;
  }, [appointments]);
  const bookedDays = useMemo(() => Object.keys(byDay).map(k => new Date(`${k}T12:00:00`)), [byDay]);
  const dayList = byDay[dayKey(selected)] || [];
  const upcoming = (appointments || []).filter(a => !a.done && new Date(a.starts_at).getTime() >= Date.now()).slice(0, 5);

  const edit = (a: Appointment) => {
    const d = new Date(a.starts_at);
    setDraft({
      id: a.id, title: a.title, date: dayKey(d), time: format(d, 'HH:mm'),
      client_name: a.client_name || '', client_phone: a.client_phone || '', location: a.location || '', notes: a.notes || '',
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const starts = new Date(`${draft.date}T${draft.time || '09:00'}`);
    if (!draft.title.trim() || isNaN(starts.getTime())) {
      toast({ title: 'Indiquez un titre, une date et une heure', variant: 'destructive' });
      return;
    }
    save.mutate(
      {
        id: draft.id, title: draft.title.trim(), starts_at: starts.toISOString(),
        client_name: draft.client_name.trim() || null, client_phone: draft.client_phone.trim() || null,
        location: draft.location.trim() || null, notes: draft.notes.trim() || null,
      },
      {
        onSuccess: () => { toast({ title: 'Rendez-vous enregistré' }); setSelected(starts); setDraft(null); },
        onError: (err: any) => toast({ title: "Le rendez-vous n'a pas pu être enregistré", description: err?.message, variant: 'destructive' }),
      },
    );
  };

  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(d => (d ? { ...d, [k]: e.target.value } : d));

  const row = (a: Appointment, withDate = false) => (
    <li key={a.id} className={cn('rounded-xl border border-border bg-card p-4', a.done && 'opacity-60')}>
      <div className="flex items-start gap-3">
        <span className="shrink-0 rounded-lg bg-primary/10 text-primary px-2.5 py-1.5 text-center leading-tight">
          <span className="block text-[15px] font-bold">{format(new Date(a.starts_at), 'HH:mm')}</span>
          {withDate && <span className="block text-[11px] font-medium">{format(new Date(a.starts_at), 'd MMM', { locale: fr })}</span>}
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn('text-[15px] font-semibold text-foreground', a.done && 'line-through')}>{a.title}</p>
          {a.client_name && <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground"><User className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{a.client_name}</span></p>}
          {a.location && <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{a.location}</span></p>}
          {a.notes && <p className="mt-1.5 text-[13px] text-foreground/80 whitespace-pre-line">{a.notes}</p>}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button onClick={() => toggle.mutate({ id: a.id, done: !a.done })} aria-label={a.done ? 'Marquer à faire' : 'Marquer fait'} title={a.done ? 'Marquer à faire' : 'Marquer fait'}
            className={cn('p-2 rounded-full transition', a.done ? 'bg-success/15 text-success' : 'text-muted-foreground hover:bg-muted')}>
            <Check className="h-4 w-4" />
          </button>
          <button onClick={() => edit(a)} aria-label="Modifier le rendez-vous" className="p-2 rounded-full text-muted-foreground hover:bg-muted transition"><Pencil className="h-4 w-4" /></button>
          <button
            onClick={() => { if (window.confirm('Supprimer ce rendez-vous ?')) remove.mutate(a.id, { onError: (err: any) => toast({ title: 'Suppression impossible', description: err?.message, variant: 'destructive' }) }); }}
            aria-label="Supprimer le rendez-vous" className="p-2 rounded-full text-destructive hover:bg-destructive/10 transition"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      {a.client_phone && <ListingContactButtons phone={a.client_phone} className="mt-3 max-w-[280px]" />}
    </li>
  );

  return (
    <div className="grid gap-4 grid-cols-1 xl:grid-cols-[auto_minmax(0,1fr)] items-start">
      <section className="bg-card rounded-xl border border-border p-3 flex flex-col items-center">
        <Calendar
          mode="single" locale={fr} weekStartsOn={1}
          selected={selected} onSelect={d => d && setSelected(d)}
          modifiers={{ booked: bookedDays }}
          modifiersClassNames={{ booked: 'relative font-bold after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-1.5 after:w-1.5 after:rounded-full after:bg-primary aria-selected:after:bg-primary-foreground' }}
          className="p-1 pointer-events-auto"
        />
        <Button className="w-full mt-2" onClick={() => setDraft(emptyDraft(selected))}>
          <CalendarPlus className="h-4 w-4" />Planifier un rendez-vous
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">Un point marque les jours avec rendez-vous.</p>
      </section>

      <div className="space-y-4 min-w-0">
        <section className="bg-card rounded-xl border border-border p-4 lg:p-5">
          <h2 className="text-[17px] font-bold text-navy dark:text-foreground capitalize">{format(selected, 'EEEE d MMMM yyyy', { locale: fr })}</h2>
          <p className="text-sm text-muted-foreground mb-3">
            {isLoading ? 'Chargement…' : dayList.length === 0 ? 'Aucun rendez-vous prévu ce jour.' : `${dayList.length} rendez-vous prévu${dayList.length > 1 ? 's' : ''}`}
          </p>
          {isError && <p className="text-sm text-destructive mb-3">Les rendez-vous n'ont pas pu être chargés. Réessayez dans un instant.</p>}
          {isLoading ? <Skeleton className="h-20 rounded-xl" /> : <ul className="space-y-3">{dayList.map(a => row(a))}</ul>}
        </section>

        {upcoming.length > 0 && (
          <section className="bg-card rounded-xl border border-border p-4 lg:p-5">
            <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy dark:text-foreground mb-3"><Clock className="h-5 w-5 text-primary" />Prochains rendez-vous</h2>
            <ul className="space-y-3">{upcoming.map(a => row(a, true))}</ul>
          </section>
        )}
      </div>

      <Dialog open={!!draft} onOpenChange={o => { if (!o) setDraft(null); }}>
        <DialogContent className="wh-desktop-blue max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'Modifier le rendez-vous' : 'Planifier un rendez-vous'}</DialogTitle>
            <DialogDescription>Le rendez-vous est enregistré dans votre calendrier.</DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={submit} className="space-y-3">
              <div><Label htmlFor="rdv-title">Objet</Label><Input id="rdv-title" value={draft.title} onChange={set('title')} placeholder="Visite de la villa à Gombe" maxLength={160} required autoFocus /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="rdv-date">Date</Label><Input id="rdv-date" type="date" value={draft.date} onChange={set('date')} required /></div>
                <div><Label htmlFor="rdv-time">Heure</Label><Input id="rdv-time" type="time" value={draft.time} onChange={set('time')} required /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><Label htmlFor="rdv-client">Client</Label><Input id="rdv-client" value={draft.client_name} onChange={set('client_name')} maxLength={120} /></div>
                <div><Label htmlFor="rdv-phone">Téléphone</Label><Input id="rdv-phone" type="tel" value={draft.client_phone} onChange={set('client_phone')} placeholder="+243…" maxLength={30} /></div>
              </div>
              <div><Label htmlFor="rdv-place">Lieu</Label><Input id="rdv-place" value={draft.location} onChange={set('location')} maxLength={200} /></div>
              <div><Label htmlFor="rdv-notes">Notes</Label><Textarea id="rdv-notes" value={draft.notes} onChange={set('notes')} rows={3} maxLength={2000} /></div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>Annuler</Button>
                <Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
