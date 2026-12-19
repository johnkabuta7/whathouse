import { useQuery } from '@tanstack/react-query';

/** Latest properties published on zwandako.com ("À la une sur Zwandako"). */
export function useFeaturedProperties() {
  return useQuery({
    queryKey: ['wp_featured_properties'],
    queryFn: async () => {
      try {
        const res = await fetch('https://zwandako.com/wp-json/wp/v2/properties?_embed&per_page=10&orderby=date&order=desc');
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Real-estate advice articles from zwandako.com ("Post Immobilier"). */
export function useConseils() {
  return useQuery({
    queryKey: ['zwandako_conseils'],
    queryFn: async () => {
      try {
        const res = await fetch('https://zwandako.com/wp-json/wp/v2/posts?_embed&per_page=15&categories=840&orderby=date&order=desc');
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      } catch { return []; }
    },
    staleTime: 5 * 60 * 1000,
  });
}
