import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, LogIn, UserPlus, Phone, ArrowLeft, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { lovable } from '@/integrations/lovable';

type Mode = 'login_phone' | 'login_email' | 'signup';

export default function Login() {
  const [mode, setMode] = useState<Mode>('login_phone');
  const [phone, setPhone] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { loginWithPhone, loginWithEmail, signup } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const passwordType = showPassword ? 'text' : 'password';
  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword(v => !v)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
    >
      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (mode === 'login_phone') {
      const trimmed = phone.trim();
      if (!/^\+\d{6,15}$/.test(trimmed)) {
        toast({ title: 'Numéro invalide', description: 'Le numéro doit commencer par le préfixe du pays (ex: +243, +33, +1...)', variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      if (!password) {
        toast({ title: 'Mot de passe requis', description: 'Entrez le mot de passe de votre compte', variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      const ok = await loginWithPhone(phone, password);
      if (ok) { navigate('/', { replace: true }); return; }
      toast({
        title: 'Connexion impossible',
        description: navigator.onLine
          ? 'Numéro ou mot de passe incorrect. Vérifiez le préfixe pays et réessayez, ou connectez-vous avec votre email.'
          : 'Pas de connexion internet. Vérifiez votre réseau puis réessayez.',
        variant: 'destructive',
      });
    } else if (mode === 'login_email') {
      if (!email.trim() || !password) {
        toast({ title: 'Champs manquants', description: 'Email et mot de passe requis', variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      const ok = await loginWithEmail(email, password);
      if (ok) { navigate('/', { replace: true }); return; }
      toast({
        title: 'Connexion impossible',
        description: 'Email ou mot de passe incorrect. Vérifiez vos identifiants puis réessayez.',
        variant: 'destructive',
      });
    } else {
      // signup
      const trimmed = phone.trim();
      if (!/^\+\d{6,15}$/.test(trimmed)) {
        toast({ title: 'Numéro invalide', description: 'Commencez par le préfixe pays (+243, +33...)', variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      if (!firstName.trim() || !lastName.trim() || !email.trim() || !agencyName.trim() || password.trim().length < 6) {
        toast({ title: 'Erreur', description: 'Nom, email réel et mot de passe de 6 caractères minimum sont obligatoires', variant: 'destructive' });
        setIsLoading(false);
        return;
      }
      const result = await signup(phone, firstName, lastName, email, password, agencyName);
      if (result.ok) {
        toast({ title: 'Compte créé !', description: 'Bienvenue sur WhatHouse' });
        navigate('/', { replace: true });
        return;
      }
      if (result.reason === 'duplicate_agency') {
        toast({ title: 'Agence déjà enregistrée', description: 'Choisissez un nom d’agence unique.', variant: 'destructive' });
      } else if (result.reason === 'duplicate') {
        toast({ title: 'Numéro déjà inscrit', description: 'Un compte existe déjà. Veuillez vous connecter.', variant: 'destructive' });
        setMode('login_phone');
      } else if (result.reason === 'duplicate_email') {
        toast({ title: 'Email déjà inscrit', description: 'Un compte existe déjà avec cet email. Veuillez vous connecter.', variant: 'destructive' });
        setMode('login_email');
      } else {
        toast({ title: 'Erreur', description: 'Impossible de créer le compte. Réessayez.', variant: 'destructive' });
      }
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-8 relative">
      <button
        type="button"
        onClick={() => navigate('/onboarding')}
        className="absolute top-4 left-4 h-10 w-10 rounded-full bg-muted flex items-center justify-center text-foreground hover:bg-muted/80 transition-colors"
        aria-label="Retour à la présentation"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center animate-fade-in">
          <div className="inline-flex items-center justify-center h-28 w-28 rounded-3xl bg-black mb-4 overflow-hidden shadow-lg">
            <img src="/whathouse-icon.png" alt="WhatHouse" className="h-full w-full object-cover" />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground">WhatHouse</h1>
          <p className="text-sm text-muted-foreground mt-1">Pro Immobilier</p>
        </div>

        <Card className="border-0 shadow-md animate-slide-up">
          <CardContent className="p-5">
            {/* Google */}
            <button
              type="button"
              disabled={isLoading}
              onClick={async () => {
                setIsLoading(true);
                const r = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin });
                if (r.error) {
                  toast({ title: 'Erreur Google', description: 'Connexion Google impossible. Réessayez.', variant: 'destructive' });
                  setIsLoading(false);
                }
                // if redirected, browser navigates away
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-border bg-card hover:bg-muted py-2.5 text-sm font-semibold text-foreground transition mb-3"
            >
              <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/>
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"/>
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.5-5.2l-6.2-5.2C29.4 35 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.5 16.2 44 24 44z"/>
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.3-4 5.7l6.2 5.2C41 35.5 44 30.1 44 24c0-1.3-.1-2.3-.4-3.5z"/>
              </svg>
              Continuer avec Google
            </button>
            <div className="flex items-center gap-2 mb-4">
              <div className="flex-1 h-px bg-border" />
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">ou</span>
              <div className="flex-1 h-px bg-border" />
            </div>
            {/* Tabs */}
            <div className="flex border-b border-border mb-4">
              <button
                type="button"
                onClick={() => setMode('login_phone')}
                className={`flex-1 py-2.5 text-[11px] font-semibold text-center transition-colors ${mode === 'login_phone' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
              >
                Téléphone
              </button>
              <button
                type="button"
                onClick={() => setMode('login_email')}
                className={`flex-1 py-2.5 text-[11px] font-semibold text-center transition-colors ${mode === 'login_email' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
              >
                Email
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`flex-1 py-2.5 text-[11px] font-semibold text-center transition-colors ${mode === 'signup' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
              >
                Inscription
              </button>
            </div>

            {mode === 'login_email' && (
              <p className="text-[11px] text-muted-foreground mb-3 leading-tight">
                Connectez-vous avec l'email et le mot de passe de votre compte WhatHouse. Les comptes <span className="font-semibold text-primary">zwandako.com</span> existants fonctionnent aussi.
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'login_email' ? (
                <>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com" className="rounded-xl pl-10" autoComplete="email" required />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input type={passwordType} value={password} onChange={e => setPassword(e.target.value)} placeholder="Mot de passe" className="rounded-xl pl-10 pr-10" autoComplete="current-password" required />
                    {passwordToggle}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">Numéro de téléphone *</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="tel"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        placeholder="+243 XXXXXXXXX"
                        className="rounded-xl pl-10"
                        required
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">⚠️ Commencez par le <span className="font-semibold text-primary">préfixe pays</span> (ex: +243, +33, +1, +32...)</p>
                  </div>
                  {mode === 'login_phone' && (
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input type={passwordType} value={password} onChange={e => setPassword(e.target.value)} placeholder="Mot de passe" className="rounded-xl pl-10 pr-10" autoComplete="current-password" required />
                      {passwordToggle}
                    </div>
                  )}
                  {mode === 'signup' && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs font-semibold text-foreground mb-1 block">Prénom *</label>
                          <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Jean" className="rounded-xl" required />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-foreground mb-1 block">Nom *</label>
                          <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Dupont" className="rounded-xl" required />
                        </div>
                      </div>
                      <div><label htmlFor="signup-agency" className="text-xs font-semibold text-foreground mb-1 block">Nom de l’agence *</label><Input id="signup-agency" value={agencyName} onChange={e => setAgencyName(e.target.value)} maxLength={120} required placeholder="Nom unique de votre agence" /></div>
                      <div>
                        <label className="text-xs font-semibold text-foreground mb-1 block">Adresse e-mail *</label>
                        <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com" className="rounded-xl" autoComplete="email" required />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-foreground mb-1 block">Mot de passe *</label>
                        <div className="relative">
                          <Input type={passwordType} value={password} onChange={e => setPassword(e.target.value)} placeholder="6 caractères minimum" className="rounded-xl pr-10" autoComplete="new-password" required minLength={6} />
                          {passwordToggle}
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1">Vous pourrez ensuite vous connecter avec votre email ou votre numéro de téléphone.</p>
                      </div>
                    </>
                  )}
                </>
              )}
              <Button type="submit" className="w-full rounded-xl font-semibold" disabled={isLoading}>
                {mode === 'signup' ? <UserPlus className="h-4 w-4 mr-2" /> : <LogIn className="h-4 w-4 mr-2" />}
                {isLoading ? 'Chargement...' : mode === 'signup' ? "S'inscrire" : 'Se connecter'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
