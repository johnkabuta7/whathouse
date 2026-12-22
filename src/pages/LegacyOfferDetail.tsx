import { useParams, Link } from 'react-router-dom';
import { useMyZwandakoLeads } from '@/hooks/use-zwandako-my-leads';
import { leadTitle, leadPrice, leadCity } from '@/hooks/use-zwandako-leads';
import { ListingContactButtons } from '@/components/ListingContactButtons';
export default function LegacyOfferDetail(){
 const {id}=useParams();const {data,isLoading}=useMyZwandakoLeads();const offer=data?.find(l=>String(l.lead_id||l.id)===id);
 if(isLoading)return <p role="status">Chargement de l’offre…</p>;
 if(!offer)return <div className="p-4"><p>Cette offre n’est pas disponible dans vos offres prises.</p><Link to="/offre-immo?source=zwandako">Retour aux offres Zwandako</Link></div>;
 return <article className="p-5 bg-card rounded-xl space-y-4"><Link to="/offre-immo?source=zwandako" className="text-primary">← Retour aux offres</Link><h1 className="text-xl font-bold">{leadTitle(offer)}</h1><p className="text-muted-foreground">{leadCity(offer)}</p><p className="text-lg text-primary font-bold">{leadPrice(offer)}</p><p className="whitespace-pre-wrap">{offer.message}</p><ListingContactButtons phone={offer.mobile||offer.phone||offer.client_phone}/></article>;
}
