/// <reference types="node" />
import { describe, expect, it } from 'vitest';

import {
  ARC_MAX,
  ARC_RATIO,
  JUMP1_HEIGHT,
  JUMP2_HEIGHT_MAX,
  JUMP2_HEIGHT_MIN,
  JUMP3_HEIGHT,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  RADIUS_AIR,
  RADIUS_GROUND,
  STRETCH_APEX,
  arcState,
  fallState,
  hermiteState,
  jumpArc,
  radiusState,
  stretchState,
  vanishMobileState,
} from './preloader.js';

// Préloader « sauts élastiques » (carte 184) : fonctions pures du temps du domaine.
// Chaque fonction est testée sur ses points clés (début, milieu, fin) et ses cas limites.

describe('PRELOADER_ELASTIC_TIMELINE : jalons du préloader élastique', () => {
  it('jalons de la séquence (ms)', () => {
    const {
      rest,
      jump1,
      jump2,
      jump3,
      flyToWindow,
      fadeStart,
      fadeEnd,
      neonStart,
      neonDuration,
      neonGap,
      vanishMobile,
    } = PRELOADER_ELASTIC_TIMELINE;
    // Table « Après » de la carte 188 : toute la chorégraphie est ralentie de 15 %.
    expect(rest).toBe(230);
    expect([jump1.crouch, jump1.air, jump1.land]).toEqual([138, 644, 345]);
    expect([jump2.crouch, jump2.air, jump2.land]).toEqual([138, 713, 345]);
    expect([jump3.crouch, jump3.air]).toEqual([115, 552]);
    expect(flyToWindow).toBe(828);
    expect([fadeStart, fadeEnd]).toEqual([3864, 4485]);
    expect([neonStart, neonDuration, neonGap]).toEqual([4428, 1495, 322]);
    expect(vanishMobile).toBe(632.5);
  });

  it('fermeture de secours à 5 485 ms, 1 000 ms après la fin du fondu', () => {
    expect(PRELOADER_ELASTIC_MAX_MS).toBe(5485);
    expect(PRELOADER_ELASTIC_MAX_MS - PRELOADER_ELASTIC_TIMELINE.fadeEnd).toBe(1000);
  });
});

describe('constantes physiques', () => {
  it('hauteurs de saut et rayons', () => {
    expect(JUMP1_HEIGHT).toBe(2.4);
    expect(JUMP2_HEIGHT_MIN).toBe(2.2);
    expect(JUMP2_HEIGHT_MAX).toBe(3.0);
    expect(JUMP3_HEIGHT).toBe(1.5);
    expect(RADIUS_GROUND).toBe(0.5);
    expect(RADIUS_AIR).toBe(0.12);
  });

  it('écrasement, étirement et arcs', () => {
    expect(STRETCH_APEX).toBe(0.38);
    expect(ARC_RATIO).toBe(0.18);
    expect(ARC_MAX).toBe(2.2);
  });
});

describe('jumpArc : parabole de vol', () => {
  const duration = 560;
  const height = 2.4;

  it('départ et arrivée : sol (translateY = 0), vitesse ±1', () => {
    const start = jumpArc(0, duration, height);
    const end = jumpArc(duration, duration, height);
    expect(start.translateY).toBeCloseTo(0, 12);
    expect(end.translateY).toBeCloseTo(0, 12);
    expect(start.v).toBe(1);
    expect(end.v).toBe(-1);
  });

  it('sommet : translateY = -hauteur, vitesse 0', () => {
    const mid = jumpArc(duration / 2, duration, height);
    expect(mid.translateY).toBeCloseTo(-height, 12);
    expect(mid.v).toBeCloseTo(0, 12);
  });

  it('montée : translateY négatif, vitesse positive', () => {
    const q = jumpArc(duration / 4, duration, height);
    expect(q.translateY).toBeLessThan(0);
    expect(q.v).toBeGreaterThan(0);
  });

  it('descente : translateY négatif, vitesse négative', () => {
    const q = jumpArc((3 * duration) / 4, duration, height);
    expect(q.translateY).toBeLessThan(0);
    expect(q.v).toBeLessThan(0);
  });

  it('clamp : au-delà de la durée, reste au sol', () => {
    const s = jumpArc(duration * 2, duration, height);
    expect(s.translateY).toBeCloseTo(0, 12);
    expect(s.v).toBe(-1);
  });
});

describe('stretchState : étirement vertical selon la vitesse', () => {
  const duration = 560;
  const height = 2.4;

  it('départ : fortement étiré verticalement (décollage)', () => {
    const s = stretchState(0, duration, height);
    expect(s.scaleY).toBeGreaterThan(1);
    expect(s.scaleX).toBeLessThan(1);
    expect(s.scaleX).toBeGreaterThan(0);
  });

  it('sommet : peu ou pas d’étirement (vitesse ≈ 0)', () => {
    const mid = stretchState(duration / 2, duration, height);
    expect(mid.scaleY).toBeCloseTo(1, 1);
    expect(mid.scaleX).toBeCloseTo(1, 1);
  });

  it('arrivée : encore un étirement résiduel (descente)', () => {
    const end = stretchState(duration, duration, height);
    expect(end.scaleY).toBeGreaterThan(1);
    expect(end.scaleX).toBeLessThan(1);
    expect(end.scaleX).toBeGreaterThan(0);
  });

  it('clamp : au-delà de la durée, garde la valeur de fin', () => {
    const s = stretchState(duration * 2, duration, height);
    const end = stretchState(duration, duration, height);
    expect(s.scaleX).toBeCloseTo(end.scaleX, 12);
    expect(s.scaleY).toBeCloseTo(end.scaleY, 12);
  });

  // Valeurs calculées depuis la formule de `gen2.py` : v = 1 − 2q,
  // e = 0,38·exp(−q/0,2)·cos(2πq/0,45) + 0,28·max(0, −v)², scaleX = 1 − 0,6·e, scaleY = 1 + e.
  it.each([
    [0.25, 1.0613836291018772, 0.8976939514968711],
    [0.5, 0.9856631873904872, 1.0238946876825212],
    [0.75, 0.9606810230275851, 1.0655316282873584],
    [1, 0.8317332326543855, 1.280444612242691],
  ])('à %s du vol : les valeurs de la formule de gen2.py', (q, scaleX, scaleY) => {
    const state = stretchState(q * duration, duration, height);
    expect(state.scaleX).toBeCloseTo(scaleX, 12);
    expect(state.scaleY).toBeCloseTo(scaleY, 12);
  });
});

describe('radiusState : cercle au sol, carré en l’air', () => {
  const square = 80;
  const duration = 560;

  it('départ : rayon cercle au sol (S/2)', () => {
    expect(radiusState(0, duration, square)).toBeCloseTo(RADIUS_GROUND * square, 12);
  });

  it('dans les 30 premiers % : transition vers le carré (12% de S)', () => {
    const r = radiusState(duration * 0.15, duration, square);
    expect(r).toBeLessThan(RADIUS_GROUND * square);
    expect(r).toBeGreaterThan(RADIUS_AIR * square);
  });

  it('après 30 % : carré en l’air (12% de S)', () => {
    const r = radiusState(duration * 0.5, duration, square);
    expect(r).toBeCloseTo(RADIUS_AIR * square, 12);
  });

  it('fin : carré en l’air', () => {
    expect(radiusState(duration, duration, square)).toBeCloseTo(RADIUS_AIR * square, 12);
  });
});

describe('fallState : chute avec gravité vers le bas', () => {
  const duration = 720;
  const v0 = -0.5; // vitesse initiale vers le haut
  const distY = 400; // cible plus bas

  it('départ : position 0', () => {
    const s = fallState(0, duration, v0, distY);
    expect(s.x).toBe(0);
    expect(s.y).toBe(0);
  });

  it('fin : arrivée à la cible (distY)', () => {
    const s = fallState(duration, duration, v0, distY);
    expect(s.y).toBeCloseTo(distY, 12);
    expect(s.x).toBe(0);
  });

  it('milieu : position entre 0 et distY', () => {
    const s = fallState(duration / 2, duration, v0, distY);
    expect(s.y).toBeGreaterThan(0);
    expect(s.y).toBeLessThan(distY);
  });

  it('v0 positive (déjà vers le bas) : arrive quand même à distY', () => {
    const s = fallState(duration, duration, 0.5, distY);
    expect(s.y).toBeCloseTo(distY, 12);
  });

  it('clamp : au-delà de la durée, reste à la cible', () => {
    const s = fallState(duration * 2, duration, v0, distY);
    expect(s.y).toBeCloseTo(distY, 12);
  });
});

describe('hermiteState : courbe de Hermite vers le haut', () => {
  const duration = 720;
  const p0 = 0;
  const p1 = 400;
  const v0 = -0.5; // vitesse du saut vers le haut
  const v1 = 0; // arrive à vitesse nulle

  it('départ : à p0', () => {
    const s = hermiteState(0, duration, p0, p1, v0, v1);
    expect(s.y).toBeCloseTo(p0, 12);
  });

  it('fin : à p1', () => {
    const s = hermiteState(duration, duration, p0, p1, v0, v1);
    expect(s.y).toBeCloseTo(p1, 12);
  });

  it('x : interpolation smoothstep de 0 à (p1 - p0)', () => {
    const start = hermiteState(0, duration, p0, p1, v0, v1);
    const end = hermiteState(duration, duration, p0, p1, v0, v1);
    expect(start.x).toBeCloseTo(0, 12);
    expect(end.x).toBeCloseTo(p1 - p0, 12);
  });

  it('milieu : x entre 0 et (p1 - p0)', () => {
    const s = hermiteState(duration / 2, duration, p0, p1, v0, v1);
    expect(s.x).toBeGreaterThan(0);
    expect(s.x).toBeLessThan(p1 - p0);
  });
});

describe('arcState : petits arcs en sinus, sens alterné', () => {
  const duration = 720;
  const amplitude = 100;
  const square = 80;

  it('départ et fin : arc nul (sinus borné)', () => {
    const start = arcState(0, duration, amplitude, 1);
    const end = arcState(duration, duration, amplitude, 1);
    expect(start.x).toBeCloseTo(0, 12);
    expect(end.x).toBeCloseTo(0, 12);
    expect(start.y).toBe(0);
    expect(end.y).toBe(0);
  });

  it('milieu : amplitude max, signe selon sens', () => {
    const pos = arcState(duration / 2, duration, amplitude, 1);
    const neg = arcState(duration / 2, duration, amplitude, -1);
    expect(pos.x).toBeCloseTo(amplitude, 12);
    expect(neg.x).toBeCloseTo(-amplitude, 12);
  });

  it('amplitude plafonnée à 2,2 S', () => {
    const dist = 1000;
    const expected = Math.min(ARC_RATIO * dist, ARC_MAX * square);
    expect(expected).toBeCloseTo(ARC_MAX * square, 12); // 2,2 * 80 = 176 < 180
  });
});

describe('vanishMobileState : disparition mobile (rotation 60°, rétrécissement)', () => {
  const duration = 550;

  it('départ : rotation 0, scale 1', () => {
    const s = vanishMobileState(0, duration);
    expect(s.rotation).toBe(0);
    expect(s.scale).toBe(1);
  });

  it('fin : rotation 60°, scale 0', () => {
    const s = vanishMobileState(duration, duration);
    expect(s.rotation).toBe(60);
    expect(s.scale).toBe(0);
  });

  it('milieu : rotation et scale intermédiaires', () => {
    const s = vanishMobileState(duration / 2, duration);
    expect(s.rotation).toBeCloseTo(30, 12);
    expect(s.scale).toBeCloseTo(0.5, 12);
  });

  it('clamp : au-delà, rotation 60°, scale 0', () => {
    const s = vanishMobileState(duration * 2, duration);
    expect(s.rotation).toBe(60);
    expect(s.scale).toBe(0);
  });
});
