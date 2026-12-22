import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useOffer, useOfferAction } from '@/hooks/use-offers';
import { useCities, useIsAppAdmin } from '@/hooks/use-data';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { toast } from 'sonner';
export default function OfferForm(){
 const {id}=useParams();const {data:isAdmin}=useIsAppAdmin();const valid=!id||/^[0-9a-f-]{36}$/i.test(id);const {user}=useAuth();const {data:offer,isLoading,isError}=useOffer(valid?id:undefined);const {data:cities}=useCities();const save=useOfferAction();const navigate=useNavigate();
 const [title,setTitle]=useState('');const [description,setDescription]=useState('');const [city,setCity]=useState('');const [price,setPrice]=useState('');
 useEffect(()=>{if(offer){setTitle(offer.title);setDescription(offer.description);setCity(offer.city_id);setPrice(offer.price);}},[offer]);
 if(id&&isLoading)return <p>Chargement…</p>;
 if(!valid||isError||(id&&(!offer||offer.user_id!==user?.id&&!isAdmin)))return <p className="p-4">Cette offre n’est pas modifiable.</p>;
 return <div className="max-w-xl mx-auto p-4 bg-card rounded-xl"><h1 className="text-xl font-bold mb-4">{id?'Modifier mon offre':'Publier une offre'}</h1><form className="space-y-4" onSubmit={e=>{e.preventDefault();save.mutate({action:'save',id,value:{title,description,city_id:city,price}},{onSuccess:data=>{toast.success('Offre enregistrée');navigate(`/offers/${data!.id}`);},onError:e=>toast.error(e.message)});}}><div><label htmlFor="offer-title">Titre de l’offre</label><Input id="offer-title" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={180}/></div><div><label htmlFor="offer-description">Description complète</label><Textarea id="offer-description" value={description} onChange={e=>setDescription(e.target.value)} required rows={6}/></div><div><label htmlFor="offer-city">Ville</label><Select value={city} onValueChange={setCity}><SelectTrigger id="offer-city"><SelectValue placeholder="Choisir la ville"/></SelectTrigger><SelectContent>{(cities||[]).map(c=><SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div><div><label htmlFor="offer-price">Prix</label><Input id="offer-price" value={price} onChange={e=>setPrice(e.target.value)} required placeholder="Ex. 500 $" maxLength={80}/></div><p className="text-xs text-muted-foreground">Une offre ne contient pas de photos.</p><div className="flex gap-2"><Button variant="outline" asChild><Link to="/offre-immo">Annuler</Link></Button><Button type="submit" disabled={save.isPending}>{save.isPending?'Enregistrement…':'Enregistrer l’offre'}</Button></div></form></div>;
}
