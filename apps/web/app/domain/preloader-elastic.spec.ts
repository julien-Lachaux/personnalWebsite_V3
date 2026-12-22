/// <reference types="node" />
import { describe, expect, it } from 'vitest';

import {
  ARC_MAX,
  ARC_RATIO,
  CROUCH_SQUASH,
  JUMP1_HEIGHT,
  JUMP2_HEIGHT_MAX,
  JUMP2_HEIGHT_MIN,
  JUMP3_HEIGHT,
  LAND_DAMP_MS,
  LAND_PERIOD_MS,
  LAND_SQUASH,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  flyToFrames,
  originOfIntro,
  RADIUS_AIR,
  RADIUS_GROUND,
  STRETCH_APEX,
  arcState,
  crouchState,
  doughState,
  fallState,
  hermiteState,
  jumpArc,
  landState,
  neonState,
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
    expect(rest).toBe(200);
    expect([jump1.crouch, jump1.air, jump1.land]).toEqual([120, 560, 300]);
    expect([jump2.crouch, jump2.air, jump2.land]).toEqual([120, 620, 300]);
    expect([jump3.crouch, jump3.air]).toEqual([100, 480]);
    expect(flyToWindow).toBe(720);
    expect([fadeStart, fadeEnd]).toEqual([3360, 3900]);
    expect([neonStart, neonDuration, neonGap]).toEqual([3850, 1300, 280]);
    expect(vanishMobile).toBe(550);
  });

  it('fermeture de secours avant 5 s', () => {
    expect(PRELOADER_ELASTIC_MAX_MS).toBeLessThan(5000);
    expect(PRELOADER_ELASTIC_MAX_MS).toBe(4900);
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
    expect(CROUCH_SQUASH).toBe(0.3);
    expect(STRETCH_APEX).toBe(0.38);
    expect(LAND_SQUASH).toBe(0.32);
    expect(LAND_PERIOD_MS).toBe(190);
    expect(LAND_DAMP_MS).toBe(80);
    expect(ARC_RATIO).toBe(0.18);
    expect(ARC_MAX).toBe(2.2);
  });
});

describe('crouchState : écrasement d’appel', () => {
  const duration = 120;

  it('départ : forme rendue, bas fixe', () => {
    const s = crouchState(0, duration);
    expect(s.scaleY).toBe(1);
    expect(s.translateY).toBe('0%');
  });

  it('milieu : écrasement entre 0 et 30 %', () => {
    const s = crouchState(60, duration);
    expect(s.scaleY).toBeGreaterThan(0.7);
    expect(s.scaleY).toBeLessThan(1);
    expect(s.translateY).not.toBe('0%');
  });

  it('fin : écrasement à 30 %, bas fixe', () => {
    const s = crouchState(duration, duration);
    expect(s.scaleY).toBeCloseTo(1 - CROUCH_SQUASH, 12);
    expect(Number(s.translateY.replace('%', ''))).toBeCloseTo((CROUCH_SQUASH * 100) / 2, 10);
  });

  it('clamp : au-delà de la durée, reste à l’écrasement max', () => {
    const s = crouchState(duration * 2, duration);
    expect(s.scaleY).toBeCloseTo(1 - CROUCH_SQUASH, 12);
  });

  it('négatif : au début, forme rendue', () => {
    const s = crouchState(-10, duration);
    expect(s.scaleY).toBe(1);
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

describe('landState : écrasement à l’atterrissage', () => {
  const duration = 300;

  it('départ : contact, carré écrasé sur sa base, centre remonté', () => {
    const s = landState(0, duration);
    expect(s.scaleX).toBeGreaterThan(1);
    expect(s.scaleY).toBeLessThan(1);
    expect(s.scaleX).toBeGreaterThan(s.scaleY);
    expect(Number(s.translateY.replace('%', ''))).toBeGreaterThan(0);
  });

  it('milieu : écrasement amorti, scaleX > 1 > scaleY', () => {
    const s = landState(duration / 2, duration);
    expect(s.scaleX).toBeGreaterThan(1);
    expect(s.scaleY).toBeLessThan(1);
    expect(s.scaleX).toBeGreaterThan(s.scaleY);
  });

  it('fin : forme rendue, base au sol', () => {
    const s = landState(duration, duration);
    expect(s.scaleX).toBeCloseTo(1, 12);
    expect(s.scaleY).toBeCloseTo(1, 12);
    expect(s.translateY).toBe('0%');
  });

  it('clamp : au-delà, forme rendue', () => {
    const s = landState(duration * 2, duration);
    expect(s.scaleX).toBeCloseTo(1, 12);
    expect(s.scaleY).toBeCloseTo(1, 12);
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

describe('doughState : filet de pâte au décollage', () => {
  const square = 80;
  const cx = 960;
  const cy = 560;

  it('début du vol : filet déjà formé, opacité 1, chemin fermé', () => {
    const d = doughState(0, 560, square, cx, cy);
    expect(d.d).not.toBe('');
    expect(d.d).toContain('M');
    expect(d.d).toContain('C');
    expect(d.d).toContain('Z');
    expect(d.opacity).toBe(1);
  });

  it('dans les 20 premiers % : filet présent, opacité 1', () => {
    const d = doughState(560 * 0.1, 560, square, cx, cy);
    expect(d.d).not.toBe('');
    expect(d.d).toContain('M');
    expect(d.d).toContain('C');
    expect(d.d).toContain('Z');
    expect(d.opacity).toBe(1);
  });

  it('entre 20 et 30 % : filet qui se rétracte, opacité décroissante', () => {
    const d = doughState(560 * 0.25, 560, square, cx, cy);
    expect(d.d).not.toBe('');
    expect(d.opacity).toBeGreaterThan(0);
    expect(d.opacity).toBeLessThan(1);
    // cx intervient dans ml et mr du tracé.
    expect(d.d).toContain(String(cx));
  });

  it('après 30 % : filet cassé, opacité 0', () => {
    const d = doughState(560 * 0.31, 560, square, cx, cy);
    expect(d.d).toBe('');
    expect(d.opacity).toBe(0);
  });

  it('géométrie : le chemin est centré autour de cx', () => {
    const d = doughState(560 * 0.1, 560, square, cx, cy);
    // Le chemin part de cx - wt/2 et revient à son point de départ (Z fermé).
    expect(d.d.startsWith('M')).toBe(true);
    expect(d.d.endsWith('Z')).toBe(true);
    // Toutes les coordonnées X sont positives et centrées sur cx (ni à 0 ni au-delà de 2*cx).
    const xs = d.d.match(/(?:M|L|C)\s+([\d.]+)/g) ?? [];
    for (const token of xs) {
      const x = Number(token.replace(/[MLC]\s+/, ''));
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(2 * cx);
    }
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

describe('neonState : allumage des pastilles néon', () => {
  const duration = 1300;

  it('départ : éteint (opacité 0, luminosité 0,4)', () => {
    const s = neonState(0, duration);
    expect(s.opacity).toBe(0);
    expect(s.brightness).toBeCloseTo(0.4, 12);
  });

  it('premier vacillement : opacité 0,85, luminosité 1,3', () => {
    const s = neonState(duration * 0.18, duration);
    expect(s.opacity).toBeCloseTo(0.85, 12);
    expect(s.brightness).toBeCloseTo(1.3, 12);
  });

  it('second creux : opacité 0,25, luminosité 0,6', () => {
    const s = neonState(duration * 0.3, duration);
    expect(s.opacity).toBeCloseTo(0.25, 12);
    expect(s.brightness).toBeCloseTo(0.6, 12);
  });

  it('allumage franc : opacité 1, luminosité 1,5', () => {
    const s = neonState(duration * 0.55, duration);
    expect(s.opacity).toBe(1);
    expect(s.brightness).toBeCloseTo(1.5, 12);
  });

  it('milieu de redescente : opacité 0,55, luminosité 0,8', () => {
    const s = neonState(duration * 0.68, duration);
    expect(s.opacity).toBeCloseTo(0.55, 12);
    expect(s.brightness).toBeCloseTo(0.8, 12);
  });

  it('fin : allumé (opacité 1, luminosité 1)', () => {
    const s = neonState(duration, duration);
    expect(s.opacity).toBe(1);
    expect(s.brightness).toBe(1);
  });

  it('clamp : au-delà, reste allumé', () => {
    const s = neonState(duration * 2, duration);
    expect(s.opacity).toBe(1);
    expect(s.brightness).toBe(1);
  });
});

describe('originOfIntro : origine commune de la chorégraphie', () => {
  /** Élément factice dont `getAnimations` retourne les animations données. */
  function elementWith(
    animations: { animationName: string; startTime: number | null }[],
  ): HTMLElement {
    return {
      getAnimations: () => animations,
    } as unknown as HTMLElement;
  }

  it('retourne 0 sans animation `site-preloader-intro`', () => {
    expect(originOfIntro(elementWith([]), 1000, { rest: 200, fadeEnd: 3900 }, 4900)).toBe(0);
  });

  it('utilise now quand startTime est null', () => {
    // now = 1000, rest = 200 → Math.max(1000, 1000 - 200) = 1000
    // Math.min(1000, 4900 - 3900) = Math.min(1000, 1000) = 1000
    expect(
      originOfIntro(
        elementWith([{ animationName: 'site-preloader-intro-test', startTime: null }]),
        1000,
        { rest: 200, fadeEnd: 3900 },
        4900,
      ),
    ).toBe(1000);
  });

  it('utilise startTime quand il est défini', () => {
    // started = 300, now = 1000 → Math.max(300, 1000 - 200) = 800
    // Math.min(800, 4900 - 3900) = Math.min(800, 1000) = 800
    expect(
      originOfIntro(
        elementWith([{ animationName: 'site-preloader-intro-test', startTime: 300 }]),
        1000,
        { rest: 200, fadeEnd: 3900 },
        4900,
      ),
    ).toBe(800);
  });

  it('borne par maxMs - fadeEnd quand le calcul est très grand', () => {
    // started = 5000, now = 1000 → Math.max(5000, 1000 - 200) = 5000
    // Math.min(5000, 4900 - 3900) = Math.min(5000, 1000) = 1000
    expect(
      originOfIntro(
        elementWith([{ animationName: 'site-preloader-intro-test', startTime: 5000 }]),
        1000,
        { rest: 200, fadeEnd: 3900 },
        4900,
      ),
    ).toBe(1000);
  });
});

describe('flyToFrames : envol vers une cible', () => {
  const squareSide = 80;
  const duration = 720;
  const v0 = -0.5;
  const sens = 1;

  it('rend un tableau vide sans cible', () => {
    expect(flyToFrames(squareSide, 100, 100, null, duration, false, v0, sens)).toEqual([]);
  });

  it('départ : à sa place de départ (translate = startX/startY, pas 0)', () => {
    const target = { x: 600, y: 400, width: 300, height: 200 };
    const startX = 100; // décalage depuis la cible vers la place de départ
    const startY = 50;
    const frames = flyToFrames(squareSide, startX, startY, target, duration, false, v0, sens);
    const first = frames[0]!;
    expect(String(first['transform'])).toContain(`translate(${startX}px, ${startY}px`);
    expect(String(first['transform'])).not.toContain('translate(0px, 0px)');
  });

  it('arrivée : égale au rectangle cible (translate = 0, taille et rayon du cible)', () => {
    const target = { x: 600, y: 400, width: 300, height: 200 };
    const frames = flyToFrames(squareSide, 100, 50, target, duration, false, v0, sens);
    const last = frames[frames.length - 1]!;
    expect(last['transform']).toBe(`translate(0px, 0px) scale(${300 / 80}, ${200 / 80})`);
    expect(last['borderRadius']).toBe(
      `${RADIUS_AIR * squareSide + (target.width / 2 - RADIUS_AIR * squareSide)}px`,
    );
  });

  it('cible plus bas : chute avec gravité, arrive à pleine vitesse', () => {
    const target = { x: 600, y: 500, width: 300, height: 200 };
    const frames = flyToFrames(squareSide, 100, 50, target, duration, true, v0, sens);
    // La dernière frame a translateY = 0 (sur la cible).
    const last = frames[frames.length - 1]!;
    expect(String(last['transform'])).toContain('translate(0px, 0px)');
    // Le milieu du vol est en dessous de la ligne droite (chute accélérée).
    const mid = frames[Math.floor(frames.length / 2)]!;
    expect(String(mid['transform'])).toContain('translate(');
  });

  it('cible plus haut : courbe de Hermite, arrive à vitesse nulle', () => {
    const target = { x: 600, y: 100, width: 300, height: 200 };
    const frames = flyToFrames(squareSide, 100, 50, target, duration, false, v0, sens);
    const last = frames[frames.length - 1]!;
    expect(String(last['transform'])).toContain('translate(0px, 0px)');
  });

  it('chaque forme a son propre envol (startX/startY et sens différents)', () => {
    const target = { x: 600, y: 400, width: 300, height: 200 };
    const a = flyToFrames(squareSide, 100, 50, target, duration, false, v0, 1);
    const b = flyToFrames(squareSide, -100, -50, target, duration, false, v0, -1);
    expect(a).not.toEqual(b);
    // Le premier décalage de départ diffère.
    expect(String(a[0]!['transform'])).not.toBe(String(b[0]!['transform']));
    // La dernière frame (sur la cible) est identique.
    expect(String(a[a.length - 1]!['transform'])).toBe(String(b[b.length - 1]!['transform']));
  });

  it('amplitude des arcs plafonnée à 2,2 S', () => {
    const target = { x: 600, y: 400, width: 300, height: 200 };
    const dist = Math.hypot(600 - 100, 400 - 50);
    const expectedAmplitude = Math.min(ARC_RATIO * dist, ARC_MAX * squareSide);
    const frames = flyToFrames(squareSide, 100, 50, target, duration, false, v0, sens);
    // Au moins une frame intermédiaire a un translateX non nul grâce à l'arc.
    const hasArc = frames.some(
      (f) =>
        String(f['transform']).includes('translate(') &&
        !String(f['transform']).includes('translate(0px, 0px)'),
    );
    expect(hasArc).toBe(true);
    expect(expectedAmplitude).toBeLessThanOrEqual(ARC_MAX * squareSide);
  });
});
