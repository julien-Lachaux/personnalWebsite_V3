import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { toProblemDetails } from './problem-details.js';

describe('HttpException à la cause nulle', () => {
  it('garde son statut et son message, sans lever à son tour', () => {
    const exception = new HttpException('Requête refusée.', 400);
    exception.cause = null;

    expect(toProblemDetails(exception, '/api/v1/cv')).toEqual({
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      detail: 'Requête refusée.',
      instance: '/api/v1/cv',
    });
  });
});
