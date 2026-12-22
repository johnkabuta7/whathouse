import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, ChevronRight, Eye, EyeOff, FileText, Mail, Moon, Play, Save, ShieldCheck, Sparkles, Sun, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme, THEME_STYLES } from '@/contexts/ThemeContext';
import { useProfile, useUpdateProfile } from '@/hooks/use-data';
import { useNotificationSettings, useUpdateNotificationSettings, usePlayTestSound } from '@/hooks/use-notifications';
import { useToast } from '@/hooks/use-toast';

/** Formulaire « Modifier le profil » : nom, téléphone, email et mot de passe. */
export function ProfileEditForm({ onDone }: { onDone?: () => void }) {
  const { user, updateEmail, updatePassword } = useAuth();
  const { data: profile } = useProfile(user?.id || '');
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState(user?.profile?.first_name || '');
  const [lastName, setLastName] = useState(user?.profile?.last_name || '');
  const [phone, setPhone] = useState(user?.profile?.phone || '');
  const [agency, setAgency] = useState('');
  const [email, setEmail] = useState(user?.email && !user.email.startsWith('phone_') ? user.email : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setFirstName(profile?.first_name || user?.profile?.first_name || '');
    setLastName(profile?.last_name || user?.profile?.last_name || '');
    setPhone(profile?.phone || user?.profile?.phone || '');
    setAgency(profile?.agency_name || '');
    setEmail((profile as any)?.email || user?.email || '');
  }, [profile, user?.email, user?.profile]);

  const handleSave = async () => {
    if (!user) return;
    if (email && email.trim() && email !== user.email) {
      const ok = await updateEmail(email.trim());
      if (!ok) { toast({ title: 'Email non modifié', description: 'Format invalide ou déjà utilisé', variant: 'destructive' }); return; }
    }
    if (password && password.trim()) {
      if (password.length < 6) { toast({ title: 'Mot de passe trop court', description: 'Minimum 6 caractères', variant: 'destructive' }); return; }
      const ok = await updatePassword(password.trim());
      if (!ok) { toast({ title: 'Mot de passe non modifié', variant: 'destructive' }); return; }
    }
    updateProfile.mutate(
      { userId: user.id, first_name: firstName, last_name: lastName, phone, email, agency_name: agency.trim() || null },
      {
        onSuccess: () => { toast({ title: 'Profil mis à jour !' }); setPassword(''); onDone?.(); },
        onError: (e: any) => toast({ title: 'Profil non enregistré', description: e.code === '23505' ? 'Ce nom d’agence est déjà utilisé.' : 'Vérifiez votre connexion puis réessayez.', variant: 'destructive' }),
      }
    );
  };

  return (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Prénom" className="rounded-full text-sm h-9" />
            <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Nom" className="rounded-full text-sm h-9" />
          </div>
          <Input aria-label="Nom de l’agence" value={agency} onChange={e => setAgency(e.target.value)} placeholder="Nom unique de l’agence" maxLength={120} />
          <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Téléphone (+33...)" className="rounded-full text-sm h-9" />
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="Votre email (optionnel)" className="rounded-full text-sm h-9 pl-10" type="email" />
          </div>
          <div className="relative">
            <Input
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Nouveau mot de passe (laisser vide pour ne pas changer)"
              className="rounded-full text-sm h-9 pr-10"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
            />
            <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground">L'email et le mot de passe vous permettront de récupérer votre compte. Non obligatoires.</p>
          <div className="flex gap-2">
            <Button onClick={handleSave} size="sm" className="flex-1 rounded-full bg-primary text-primary-foreground" disabled={updateProfile.isPending}>
              <Save className="h-3.5 w-3.5 mr-1" />Sauvegarder
            </Button>
            {onDone && <Button variant="outline" size="sm" onClick={onDone} className="rounded-full">Annuler</Button>}
          </div>
        </div>
  );
}

export function PrefsPanel() {
  return (
            <section className="pb-3 animate-fade-in">
              <p className="text-[11px] text-muted-foreground mb-2">Personnalisez WhatHouse, votre langue et votre ville de travail par défaut.</p>
              <div className="rounded-2xl bg-card border border-border overflow-hidden divide-y divide-border">
                <div className="flex items-center gap-3 p-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><Sparkles className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Langue</p>
                    <p className="text-xs text-muted-foreground">Français (par défaut). L'anglais et le lingala arrivent bientôt.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex items-center gap-3 p-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><Sparkles className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Ville préférée</p>
                    <p className="text-xs text-muted-foreground">Kinshasa — utilisée par défaut pour cibler les demandes et vos annonces.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </section>
  );
}

export function SecurityPanel() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id || '');
  const updateProfile = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  return (
    <>
            <section className="pb-3 animate-fade-in">
              <p className="text-[11px] text-muted-foreground mb-2">Votre compte WhatHouse est le même que votre compte Zwandako.</p>
              <div className="rounded-2xl bg-card border border-border overflow-hidden divide-y divide-border">
                <button onClick={() => setEditing(e => !e)} className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition text-left">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><ShieldCheck className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Changer le mot de passe</p>
                    <p className="text-xs text-muted-foreground">Le même mot de passe fonctionne sur www.whathouse.com et zwandako.com.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
                <div className="flex items-start gap-3 p-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0"><EyeOff className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-semibold text-foreground">Mode fantôme</p>
                    <p className="text-xs text-muted-foreground">Masque votre statut en ligne, votre dernière connexion et les accusés de lecture dans les groupes.</p>
                  </div>
                  <Switch
                    checked={(profile as any)?.ghost_mode ?? false}
                    onCheckedChange={(checked) => user && updateProfile.mutate({ userId: user.id, ghost_mode: checked } as any)}
                  />
                </div>
              </div>
            </section>
      {editing && (
        <div className="rounded-2xl bg-card border border-border p-3 mb-3 animate-fade-in">
          <ProfileEditForm onDone={() => setEditing(false)} />
        </div>
      )}
    </>
  );
}

export function HelpPanel() {
  const navigate = useNavigate();
  return (
            <section className="pb-3 animate-fade-in">
              <p className="text-[11px] text-muted-foreground mb-2">Mode d'emploi, engagements et documents légaux.</p>
              <div className="rounded-2xl bg-card border border-border overflow-hidden divide-y divide-border">
                <Link to="/legal/tuto" className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><BookOpen className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Tuto — Comment ça marche</p>
                    <p className="text-xs text-muted-foreground">Publier, prendre une demande client, générer votre carte de visite pro.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
                <Link to="/legal/avantages" className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><Sparkles className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Avantages de l'application</p>
                    <p className="text-xs text-muted-foreground">Répertoire pro, groupes privés, matches automatiques et visibilité sur Zwandako.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
                <button onClick={() => navigate('/legal/confidentialite')} className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition text-left">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><ShieldCheck className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Politique de confidentialité</p>
                    <p className="text-xs text-muted-foreground">WhatHouse protège vos contacts, annonces, groupes et échanges professionnels.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
                <button onClick={() => navigate('/legal/cgu')} className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition text-left">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><FileText className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Conditions d'utilisation</p>
                    <p className="text-xs text-muted-foreground">Publiez des annonces réelles et respectez les règles Zwandako et WhatHouse.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
                <button onClick={() => navigate('/legal/a-propos')} className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition text-left">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><BookOpen className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">À propos de WhatHouse</p>
                    <p className="text-xs text-muted-foreground">Un outil pro pour agents, agences, propriétaires et promoteurs immobiliers.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
                <Link to="/legal/terms" className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><ShieldCheck className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Termes & Confidentialité</p>
                    <p className="text-xs text-muted-foreground">Version consolidée des conditions générales et de la charte de confidentialité.</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </div>
            </section>
  );
}

export function AppearancePanel() {
  const { user } = useAuth();
  const { theme, toggleTheme, themeStyle, setThemeStyle } = useTheme();
  const { data: profile } = useProfile(user?.id || '');
  const { data: notifSettings } = useNotificationSettings();
  const updateNotifSettings = useUpdateNotificationSettings();
  const updateProfile = useUpdateProfile();
  const playTestSound = usePlayTestSound();
  const [showStylePicker, setShowStylePicker] = useState(false);
  return (
            <section className="pb-3 space-y-1 animate-fade-in">



            {themeStyle !== 'mocha' && (
              <div className="w-full flex items-center gap-3 py-3 border-b border-border">
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
                  {theme === 'dark' ? <Moon className="h-4 w-4 text-primary" /> : <Sun className="h-4 w-4 text-primary" />}
                </div>
                <span className="text-sm text-foreground flex-1 text-left">Mode sombre</span>
                <Switch checked={theme === 'dark'} onCheckedChange={toggleTheme} />
              </div>
            )}

            <div className="py-3 border-b border-border">
              <button
                type="button"
                onClick={() => setShowStylePicker(s => !s)}
                className="w-full flex items-center gap-3"
              >
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center"><Sparkles className="h-4 w-4 text-primary" /></div>
                <span className="text-sm text-foreground flex-1 text-left">Style de thème</span>
                <span className="text-[11px] text-muted-foreground capitalize">{themeStyle}</span>
                <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${showStylePicker ? 'rotate-90' : ''}`} />
              </button>
              {showStylePicker && (
                <div className="grid grid-cols-3 gap-2 mt-3 pl-12 pr-1 animate-fade-in">
                  {THEME_STYLES.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setThemeStyle(s.id)}
                      className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-lg transition ${themeStyle === s.id ? 'bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted/50 border border-border'}`}
                    >
                      <div
                        className="h-6 w-6 rounded-sm shrink-0 border border-border"
                        style={{ background: s.preview }}
                      />
                      <span className="text-[11px] font-medium text-foreground capitalize">{s.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* La couleur d'accent est maintenant fixée par le style de thème (classique → orange, mocha → cuivré, nature → bleu). */}

            <div className="w-full flex items-center gap-3 py-3 border-b border-border">
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center"><Bell className="h-4 w-4 text-primary" /></div>
              <span className="text-sm text-foreground flex-1 text-left">Notifications sonores</span>
              <Switch
                checked={notifSettings?.sound_enabled ?? true}
                onCheckedChange={(checked) => user && updateNotifSettings.mutate({ userId: user.id, sound_enabled: checked })}
              />
            </div>

            <div className="w-full flex items-start gap-3 py-3 border-b border-border">
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0"><EyeOff className="h-4 w-4 text-primary" /></div>
              <div className="flex-1 text-left">
                <p className="text-sm text-foreground">Mode fantôme</p>
                <p className="text-[11px] text-muted-foreground">Masque votre statut en ligne, dernière connexion et accusés de lecture.</p>
              </div>
              <Switch
                checked={(profile as any)?.ghost_mode ?? false}
                onCheckedChange={(checked) => user && updateProfile.mutate({ userId: user.id, ghost_mode: checked } as any)}
              />
            </div>

            {notifSettings?.sound_enabled !== false && (
              <div className="py-3 border-b border-border">
                <div className="flex items-center gap-3 mb-2">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center"><Volume2 className="h-4 w-4 text-primary" /></div>
                  <span className="text-sm text-foreground flex-1">Son : {notifSettings?.sound_type || 'default'}</span>
                  <button onClick={playTestSound} className="p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition">
                    <Play className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex gap-2 pl-12">
                  {['default', 'chime', 'bell'].map(s => (
                    <button key={s} onClick={() => user && updateNotifSettings.mutate({ userId: user.id, sound_type: s })}
                      className={`px-3 py-1 rounded-full text-xs font-medium ${notifSettings?.sound_type === s || (!notifSettings?.sound_type && s === 'default') ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="pl-12 mt-3">
                  <p className="text-xs text-muted-foreground mb-1">Volume : {notifSettings?.volume ?? 80}%</p>
                  <Slider
                    value={[notifSettings?.volume ?? 80]}
                    onValueChange={([v]) => user && updateNotifSettings.mutate({ userId: user.id, volume: v })}
                    max={100} step={10} className="w-full"
                  />
                </div>
              </div>
            )}

            </section>
  );
}
