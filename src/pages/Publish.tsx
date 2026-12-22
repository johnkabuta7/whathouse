import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ListingComposer } from '@/components/ListingComposer';
export default function Publish() {
  const navigate = useNavigate();
  return <div className="max-w-xl mx-auto bg-card rounded-xl overflow-hidden"><header className="flex items-center gap-3 p-4 border-b border-border"><Link to="/" aria-label="Retour à l’accueil"><ArrowLeft className="h-5 w-5" /></Link><h1 className="text-lg font-bold">Publier une annonce</h1></header><ListingComposer onDone={() => navigate('/')} onCancel={() => navigate('/')} /></div>;
}
