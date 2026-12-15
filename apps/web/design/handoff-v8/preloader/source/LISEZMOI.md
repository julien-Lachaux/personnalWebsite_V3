# Préloader « carrés » — sources de maquette (14 déc. 2026)

Copie des deux composants du canvas « Squelettes et préloaders — Site perso V3 »
(https://claude.ai/artifact/SWdpKhYTC6rC7FjPAdWGcE), page « Préloader en carrés », validés par Julien le 14 déc. 2026.

- `Pre-hd.dc.html` : full HD 1920 × 1080, thème en prop (`sombre` | `clair`).
- `Pre-mobile.dc.html` : mobile 390 × 844, même logique.

Ce sont des maquettes au format du canvas (`.dc.html`) : elles importent les planches v8 `S-*.dc.html`
(handoff v8) pour la page qui apparaît à la fin. Les `@keyframes` donnent la chorégraphie, les couleurs
et les positions cibles mesurées sur les planches v8 ; l'implémentation calcule les positions depuis le DOM.
Aucune donnée personnelle.
