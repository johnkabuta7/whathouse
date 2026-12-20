ALTER TABLE public.site_blocks DROP CONSTRAINT site_blocks_type_check;
ALTER TABLE public.site_blocks ADD CONSTRAINT site_blocks_type_check CHECK (type = ANY (ARRAY[
  'hero','zwandako','vedette','conseils','groupes_actifs','contacts','slider','groupes_choisis','image','annonce',
  'creer_groupe','inviter_amis','publier_annonce','rejoindre_groupe','mon_groupe','nouvelle_annonce','client_interesse','confiance'
]));

UPDATE public.site_blocks SET sort_order = sort_order + 5 WHERE zone = 'home_col3';

INSERT INTO public.site_blocks (zone, type, title, config, sort_order, active) VALUES
  ('home_col3', 'confiance', 'Bandeau de confiance', '{}'::jsonb, 0, true),
  ('home_col3', 'creer_groupe', 'Créer un groupe', '{"text":"Rassemblez votre réseau"}'::jsonb, 1, true),
  ('home_col3', 'inviter_amis', 'Inviter des amis', '{"text":"Développez votre cercle"}'::jsonb, 2, true),
  ('home_col3', 'publier_annonce', 'Publier une annonce', '{"text":"Partagez une opportunité"}'::jsonb, 3, true),
  ('home_col3', 'rejoindre_groupe', 'Rejoindre un groupe', '{"text":"Échangez avec des pros"}'::jsonb, 4, true);