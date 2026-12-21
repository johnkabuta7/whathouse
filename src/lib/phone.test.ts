import { describe, expect, it } from 'vitest';
import { contactPhoneIn, telNumber, waDigits } from './phone';

describe('liens de contact d\'une annonce', () => {
  it('WhatsApp reçoit uniquement des chiffres, sans + ni 00', () => {
    expect(waDigits('+243 810 000 000')).toBe('243810000000');
    expect(waDigits('00243-810-000-000')).toBe('243810000000');
    expect(waDigits(null)).toBe('');
  });
  it("l'appel garde le + du début", () => {
    expect(telNumber('+243 810 000 000')).toBe('+243810000000');
    expect(telNumber('0810 000 000')).toBe('0810000000');
  });
  it("retrouve le contact publié dans le texte d'une annonce", () => {
    expect(contactPhoneIn('Belle villa.\nPublié par : Jean\nContact : +243 810 000 000')).toBe('+243 810 000 000');
    expect(contactPhoneIn('Contact : Non renseigné')).toBe('');
    expect(contactPhoneIn('Villa de 4 chambres')).toBe('');
  });
});
