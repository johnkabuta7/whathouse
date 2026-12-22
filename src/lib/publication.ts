export function validateListing(value: { title: string; description: string; city_id?: string | null; price?: string; images: string[] }) {
  if (!value.title.trim() || !value.description.trim()) throw new Error('Titre et description obligatoires.');
  if (!value.city_id) throw new Error('Choisissez une ville.');
  if (!value.price?.trim()) throw new Error('Indiquez le prix.');
  if (!value.images.length) throw new Error('Ajoutez au moins une photo.');
}
export function validateOffer(value: { title: string; description: string; city_id?: string; price: string }) {
  if (!value.title.trim() || !value.description.trim() || !value.city_id || !value.price.trim()) throw new Error('Titre, description, ville et prix obligatoires.');
}
export function publicationError(error: { code?: string; message?: string }) {
  if (error.code === '42501') return 'Vous ne pouvez pas publier dans ce groupe. Vérifiez que vous en êtes toujours membre.';
  if (error.code === '23503') return 'Le groupe ou la ville n’est plus disponible. Choisissez à nouveau votre destination.';
  return 'Enregistrement impossible. Vos textes et photos sont conservés ; vérifiez votre connexion puis réessayez.';
}
