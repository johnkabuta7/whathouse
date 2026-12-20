/** Chiffres d'un numéro pour un lien WhatsApp (wa.me n'accepte que des chiffres, sans + ni 00). */
export function waDigits(phone?: string | null): string {
  return String(phone || '').replace(/[^0-9]/g, '').replace(/^00/, '');
}

/** Numéro composable par le téléphone (garde le + du début). */
export function telNumber(phone?: string | null): string {
  const p = String(phone || '').trim();
  return (p.startsWith('+') ? '+' : '') + p.replace(/[^0-9]/g, '');
}
