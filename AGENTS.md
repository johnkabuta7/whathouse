# AGENTS.md

- Site content the admin edits (hero banners, home content columns: zone `home_col3` is shown as Colonne 4, `home_col4` as Colonne 5) is data in `public.site_blocks`, read through `src/hooks/use-site-blocks.ts` with a built-in default layout. Why: the admin changes the home from the dashboard without code, and the page never renders empty offline.
- Screens shared by Profil, Business and the dashboards live in `src/components/profile/` as self-contained panels. Why: one implementation per feature, reused in phone and desktop layouts.
- Uploads to the `listings` storage bucket go through `uploadToOwnFolder` in `src/hooks/use-data.ts`, under the signed-in user's own folder. Why: storage only accepts files whose first folder is the user's id.
- On large screens `src/components/Layout.tsx` renders one frame for every page except `/admin*`: top bar, `src/components/shell/SiteSideNav.tsx`, the routed page, `src/components/shell/SiteAside.tsx`; pages never render their own side menu. Why: one menu and one groups column everywhere, without duplicates.
