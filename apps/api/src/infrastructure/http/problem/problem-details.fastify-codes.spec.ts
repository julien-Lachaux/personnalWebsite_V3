import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { toProblemDetails } from './problem-details.js';

/** Détails français des erreurs Fastify connues (RCB-5, lot 64) ; un code absent de la table garde le message de l'erreur. */
describe('toProblemDetails : erreurs Fastify à code connu', () => {
  it.each([
    [
      'FST_ERR_CTP_BODY_TOO_LARGE',
      413,
      'Request body is too large',
      'Le corps de la requête est trop volumineux.',
    ],
    [
      'FST_ERR_CTP_INVALID_JSON_BODY',
      400,
      'Body is not valid JSON but content-type is set to JSON',
      'Le corps de la requête n’est pas un JSON valide.',
    ],
    [
      'FST_ERR_CTP_EMPTY_JSON_BODY',
      400,
      "Body cannot be empty when content-type is set to 'application/json'",
      'Le corps de la requête JSON ne peut pas être vide.',
    ],
    [
      'FST_ERR_CTP_INVALID_MEDIA_TYPE',
      415,
      'Unsupported Media Type: text/plain',
      'Le type de contenu de la requête n’est pas pris en charge.',
    ],
    [
      'FST_ERR_CTP_INVALID_CONTENT_LENGTH',
      400,
      'Request body size did not match Content-Length',
      'La taille du corps de la requête ne correspond pas à son en-tête Content-Length.',
    ],
  ])('%s : détail en français, sans le message anglais', (code, statusCode, message, detail) => {
    const error = Object.assign(new Error(message), { code, statusCode });

    expect(toProblemDetails(error, '/x')).toMatchObject({ status: statusCode, detail });
  });

  it('lit le code sur la cause d’une HttpException (enveloppe de l’adaptateur Nest)', () => {
    const cause = Object.assign(new Error('Request body is too large'), {
      code: 'FST_ERR_CTP_BODY_TOO_LARGE',
      statusCode: 413,
    });
    const exception = new HttpException('Request body is too large', 413, { cause });

    expect(toProblemDetails(exception, '/x')).toMatchObject({
      status: 413,
      detail: 'Le corps de la requête est trop volumineux.',
    });
  });

  it.each([
    ['absente', undefined],
    ['null', null],
    ['chaîne', 'FST_ERR_CTP_BODY_TOO_LARGE'],
    ['erreur sans code', new Error('autre')],
    ['code qui n’est pas une chaîne', { code: 413 }],
    ['code inconnu', { code: 'FST_ERR_AUTRE' }],
  ])('garde le message d’une HttpException dont la cause est %s', (_label, cause) => {
    const exception = new HttpException('Message public', 400, { cause });

    expect(toProblemDetails(exception, '/x').detail).toBe('Message public');
  });

  it('garde le message de l’erreur pour un code absent de la table', () => {
    const error = Object.assign(new Error('Message public'), {
      code: 'FST_ERR_AUTRE',
      statusCode: 400,
    });

    expect(toProblemDetails(error, '/x')).toMatchObject({ status: 400, detail: 'Message public' });
  });

  it.each([['constructor'], [42], [null]])(
    'ignore un code %j qui n’est pas dans la table (aucune clé héritée)',
    (code) => {
      const error = Object.assign(new Error('Message public'), { code, statusCode: 400 });

      expect(toProblemDetails(error, '/x').detail).toBe('Message public');
    },
  );

  it('un code connu sur un statut 5xx reste une erreur interne générique', () => {
    const error = Object.assign(new Error('secret'), {
      code: 'FST_ERR_CTP_BODY_TOO_LARGE',
      statusCode: 500,
    });

    expect(toProblemDetails(error, '/x')).toMatchObject({
      status: 500,
      detail: 'Une erreur interne est survenue.',
    });
  });
});
