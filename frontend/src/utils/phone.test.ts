import { describe, expect, it } from 'vitest';
import { customerResetUrl, readResetToken, toWhatsAppNumber, whatsAppLink } from './phone';

const TOKEN = 'a'.repeat(64);

describe('toWhatsAppNumber', () => {
  it('ajoute l’indicatif ivoirien à un numéro local', () => {
    expect(toWhatsAppNumber('07 07 14 59 59')).toBe('2250707145959');
  });
  it('garde un numéro déjà international', () => {
    expect(toWhatsAppNumber('+225 07 00 00 00 01')).toBe('2250700000001');
    expect(toWhatsAppNumber('00225 0700000001')).toBe('2250700000001');
    expect(toWhatsAppNumber('+33 6 12 34 56 78')).toBe('33612345678');
  });
});

describe('liens de réinitialisation', () => {
  it('place le jeton dans le fragment, relisible par la page', () => {
    const url = customerResetUrl('https://exemple.test', 'chez-awa', TOKEN);
    expect(url).toBe(`https://exemple.test/r/chez-awa#reset=${TOKEN}`);
    expect(readResetToken(new URL(url).hash)).toBe(TOKEN);
  });
  it('ignore un fragment invalide', () => {
    expect(readResetToken('#reset=pas-un-jeton')).toBeNull();
    expect(readResetToken('')).toBeNull();
  });
  it('encode le message WhatsApp', () => {
    expect(whatsAppLink('0700000001', 'Bonjour & merci')).toBe('https://wa.me/2250700000001?text=Bonjour%20%26%20merci');
  });
});
