/** Chiffres d'un numéro pour un lien WhatsApp (wa.me n'accepte que des chiffres, sans + ni 00). */
export function waDigits(phone?: string | null): string {
  return String(phone || '').replace(/[^0-9]/g, '').replace(/^00/, '');
}

/** Numéro composable par le téléphone (garde le + du début). */
export function telNumber(phone?: string | null): string {
  const p = String(phone || '').trim();
  return (p.startsWith('+') ? '+' : '') + p.replace(/[^0-9]/g, '');
}

/** Numéro publié dans le texte d'une annonce (« Contact : +243… »), sinon chaîne vide. */
export function contactPhoneIn(text?: string | null): string {
  const m = String(text || '').match(/Contact\s*:\s*(\+?[0-9][0-9 ().-]{6,20}[0-9])/i);
  return m ? m[1].trim() : '';
}
