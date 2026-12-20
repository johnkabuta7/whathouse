import { useEffect, useState } from 'react';
import { ClipboardList, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { OUTCOMES, useSaveTakeReport, useTakeReports, type ReportSource, type TakeReport } from '@/hooks/use-take-reports';
import { cn } from '@/lib/utils';

export type ReportTarget = { source: ReportSource; refId: string; title: string };

/** Bouton « Rapport » d'une annonce ou d'une demande prise. */
export function ReportButton({ target, onOpen, className }: { target: ReportTarget; onOpen: (t: ReportTarget) => void; className?: string }) {
  const { data: reports } = useTakeReports();
  const has = !!reports?.[`${target.source}:${target.refId}`];
  return (
    <button
      type="button"
      onClick={e => { e.preventDefault(); e.stopPropagation(); onOpen(target); }}
      className={cn('inline-flex items-center justify-center gap-1.5 font-semibold border transition', has ? 'border-primary bg-primary/10 text-primary' : 'border-border text-foreground hover:bg-muted', className)}
    >
      <ClipboardList className="h-4 w-4" />{has ? 'Voir le rapport' : 'Rédiger un rapport'}
    </button>
  );
}

/** Rapport de suivi : ce qui s'est passé après la prise. */
export function TakeReportDialog({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const { data: reports } = useTakeReports();
  const save = useSaveTakeReport();
  const { toast } = useToast();
  const existing = target ? reports?.[`${target.source}:${target.refId}`] : undefined;
  const [outcome, setOutcome] = useState<TakeReport['outcome']>('en_cours');
  const [content, setContent] = useState('');
  useEffect(() => {
    setOutcome(existing?.outcome || 'en_cours');
    setContent(existing?.content || '');
  }, [target?.source, target?.refId, existing?.id]);

  const submit = () => {
    if (!target) return;
    save.mutate(
      { source: target.source, ref_id: target.refId, title: target.title, outcome, content: content.trim() },
      {
        onSuccess: () => { toast({ title: 'Rapport enregistré' }); onClose(); },
        onError: (e: any) => toast({ title: "Le rapport n'a pas pu être enregistré", description: e?.message, variant: 'destructive' }),
      },
    );
  };

  return (
    <Dialog open={!!target} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="wh-desktop-blue max-w-lg">
        <DialogHeader>
          <DialogTitle>Rapport</DialogTitle>
          <DialogDescription className="line-clamp-2">{target?.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-foreground mb-2">Résultat</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Résultat">
              {OUTCOMES.map(o => (
                <button
                  key={o.value} type="button" role="radio" aria-checked={outcome === o.value}
                  onClick={() => setOutcome(o.value)}
                  className={cn('h-9 px-3.5 rounded-full border text-sm font-medium transition', outcome === o.value ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-foreground hover:bg-muted')}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="report-content" className="text-sm font-medium text-foreground">Compte rendu</label>
            <Textarea
              id="report-content" value={content} onChange={e => setContent(e.target.value)} rows={6} maxLength={4000}
              placeholder="Client contacté, visite, proposition, suite à donner…" className="mt-2"
            />
          </div>
          {existing && <p className="text-xs text-muted-foreground">Dernière mise à jour : {new Date(existing.updated_at).toLocaleString('fr-FR')}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={submit} disabled={save.isPending || !content.trim()}>
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer le rapport
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
