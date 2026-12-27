import { describe, expect, it } from 'vitest';

import { COPIED_MS, phoneNumber } from './contact.js';

describe('phoneNumber', () => {
  it('garde le texte configuré pour l’affichage et retire les séparateurs des liens', () => {
    expect(phoneNumber('  +33 6 00 00 00 00 ')).toEqual({
      display: '+33 6 00 00 00 00',
      tel: 'tel:+33600000000',
      sms: 'sms:+33600000000',
    });
  });

  it('admet un numéro sans « + », avec points ou tirets', () => {
    expect(phoneNumber('06.00.00-00.00')?.tel).toBe('tel:0600000000');
  });

  it('admet le plus court numéro, six caractères, pas cinq', () => {
    expect(phoneNumber('123456')?.display).toBe('123456');
    expect(phoneNumber('12345')).toBeNull();
  });

  it.each([
    '',
    '   ',
    'absent',
    '+33 6 00 00 00 00?body=x',
    'tel:+33600000000',
    '++33600000000',
    '06 00 00 00 00 ,1',
    'a 0600000000',
  ])('refuse « %s »', (value) => {
    expect(phoneNumber(value)).toBeNull();
  });

  it('refuse un séparateur en tête ou en fin', () => {
    expect(phoneNumber('.0600000000')).toBeNull();
    expect(phoneNumber('0600000000-')).toBeNull();
  });

  it('laisse « Copié » deux secondes', () => {
    expect(COPIED_MS).toBe(2000);
  });
});
