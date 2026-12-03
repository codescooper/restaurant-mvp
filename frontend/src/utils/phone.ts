// Numéro au format attendu par wa.me : chiffres seuls, indicatif pays inclus.
// Les numéros ivoiriens (10 chiffres commençant par 0) saisis sans indicatif reçoivent +225.
export function toWhatsAppNumber(phone: string, defaultCountryCode = '225'): string {
  let digits = phone.replace(/\D/g, '').replace(/^00/, '');
  if (digits.length === 10 && digits.startsWith('0')) digits = defaultCountryCode + digits;
  return digits;
}

export function whatsAppLink(phone: string, message: string): string {
  return `https://wa.me/${toWhatsAppNumber(phone)}?text=${encodeURIComponent(message)}`;
}

// Le jeton passe dans le fragment (#) : jamais envoyé au serveur ni dans l'en-tête Referer.
export function customerResetUrl(origin: string, slug: string, token: string): string {
  return `${origin}/r/${encodeURIComponent(slug)}#reset=${token}`;
}

export function readResetToken(hash: string): string | null {
  const match = /(?:^#|&)reset=([a-f0-9]{64})(?:&|$)/.exec(hash);
  return match ? match[1] : null;
}
