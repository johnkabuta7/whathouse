# AGENTS.md

- Site content the admin edits (hero banners, home columns 3 and 4) is data in `public.site_blocks`, read through `src/hooks/use-site-blocks.ts` with a built-in default layout. Why: the admin changes the home from the dashboard without code, and the page never renders empty offline.
- Screens shared by Profil, Business and the dashboards live in `src/components/profile/` as self-contained panels. Why: one implementation per feature, reused in phone and desktop layouts.
