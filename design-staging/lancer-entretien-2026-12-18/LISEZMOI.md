# « Lancer l'entretien » — sources de maquette (18 déc. 2026)

Copie du canvas « Lancer l'entretien — Site perso V3 » (https://claude.ai/artifact/AVncDgertw7JWp8zuNk8Ts),
validé par Julien le 18 déc. 2026.

- `Main.dc.html` : animation bureau, full HD 1920 × 1080, thème sombre (boucle de 8 s).
- `Mobile-anim.dc.html` : animation mobile 390 × 844, thème sombre, même chorégraphie que le bureau.
- `ContactCard.dc.html` : la fiche `contact.sh`, props `theme` (`sombre` | `clair`) et `device` (`bureau` | `mobile`).
  États, survol, « Copié ✓ » et annonce `role=status` y sont décrits.
- `Final-bureau-clair.dc.html`, `Final-mobile-clair.dc.html` : fiche finale en thème clair.
- `canvas.json` : notes du canvas (chorégraphie, actions, survol, accessibilité, points à trancher).

Les animations importent les planches v8 `S-fullhd-1920-sombre.dc.html` et `S-mobile-390-sombre.dc.html`
(déjà versées dans `apps/web/design/handoff-v8/design/reference/`). Les `@keyframes` donnent la
chorégraphie, les couleurs et les positions mesurées sur ces planches ; l'implémentation calcule les
positions depuis le DOM. Classes, variables et `@keyframes` préfixées `le-` et `lec-` (les styles des
planches importées sont globaux dans le canvas).

Aucune donnée personnelle : `contact@example.org` et `+33 6 00 00 00 00` sont des placeholders.
