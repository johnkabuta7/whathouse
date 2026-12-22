import { useParams, Link } from 'react-router-dom';
import { useOffer, useOfferAuthor, useOfferMarks, useOfferAction } from '@/hooks/use-offers';
import { useIsAppAdmin } from '@/hooks/use-data';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Phone, MessageCircle, Bookmark } from 'lucide-react';
import { telNumber, waDigits } from '@/lib/phone';
import { toast } from 'sonner';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
export default function OfferDetail(){
 const {id}=useParams();const {data:isAdmin}=useIsAppAdmin();const valid=!!id&&/^[0-9a-f-]{36}$/i.test(id);const {user}=useAuth();const {data:offer,isLoading,isError}=useOffer(valid?id:undefined);const {data:owner}=useOfferAuthor(valid?id:undefined);const {data:marks}=useOfferMarks();const action=useOfferAction();
 if(isLoading)return <p role="status">Chargement de l’offre…</p>;
 if(!valid||isError||!offer)return <div className="p-4"><p>Offre indisponible.</p><Link to="/offre-immo">Retour aux offres</Link></div>;
 const mine=offer.user_id===user?.id;const favorite=marks?.favorites.includes(offer.id);const taken=marks?.takes.includes(offer.id);const digits=waDigits(owner?.phone);
 const mutate=(act:'take'|'favorite'|'unfavorite'|'delete')=>action.mutate({action:act,id:offer.id},{onSuccess:()=>toast.success(act==='take'?'Offre enregistrée dans vos offres prises':'Modification enregistrée'),onError:e=>toast.error(e.message)});
 return <article className="p-5 bg-card rounded-xl space-y-4" data-no-swipe><Link to="/offre-immo" className="text-primary text-sm">← Retour aux offres</Link><h1 className="text-2xl font-bold break-words">{offer.title}</h1><p className="text-muted-foreground">{offer.cities?.name}</p><p className="text-xl font-bold text-primary">{offer.price}</p><p className="whitespace-pre-wrap leading-relaxed">{offer.description}</p><p className="text-sm text-muted-foreground">{[owner?.first_name,owner?.last_name,owner?.agency_name].filter(Boolean).join(' · ')}</p>
 {digits?<div className="flex gap-3 items-center"><a aria-label="Appeler l’auteur" href={`tel:${telNumber(owner?.phone)}`} className="h-11 w-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center"><Phone className="h-5 w-5"/></a><a aria-label="Contacter l’auteur sur WhatsApp" href={`https://wa.me/${digits}?text=${encodeURIComponent(`Bonjour, votre offre « ${offer.title} » m’intéresse.`)}`} target="_blank" rel="noopener noreferrer" className="h-11 px-4 rounded-full bg-success text-success-foreground flex items-center gap-2"><WhatsAppIcon className="h-5 w-5"/>WhatsApp</a></div>:<p className="text-sm text-muted-foreground">L’auteur n’a pas encore renseigné son numéro de téléphone.</p>}
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={action.isPending} onClick={()=>mutate(favorite?'unfavorite':'favorite')}><Bookmark className="h-4 w-4 mr-2"/>{favorite?'Retirer des favoris':'Ajouter aux favoris'}</Button>{mine||isAdmin?<><Button asChild><Link to={`/offers/${offer.id}/edit`}>Modifier mon offre</Link></Button><Button variant="destructive" disabled={action.isPending} onClick={()=>{if(confirm('Supprimer cette offre ?'))mutate('delete');}}>Supprimer mon offre</Button></>:null}{!mine && <Button disabled={taken||action.isPending} onClick={()=>mutate('take')}>{taken?'Offre prise':'Enregistrer cette offre prise'}</Button>}</div></article>;
}
