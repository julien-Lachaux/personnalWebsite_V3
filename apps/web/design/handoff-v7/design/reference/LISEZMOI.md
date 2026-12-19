# Planches de référence du handoff v7

Les 25 sources `.dc.html` du canvas « Site perso V3 — Mosaïque », versées telles quelles (copie
octet pour octet de l'artifact, 9 déc. 2026). Aucune capture PNG : ce lot n'exporte rien et ne
demande aucun navigateur (voir `../../README.md`).

Deux pages du canvas :

- **`V-*` : « Validé — à développer »** (1er déc. 2026), 16 planches ;
- **`C-*` : « Corrections review V6 »** (9 déc. 2026), 9 planches. Elles reprennent les planches `V-*`
  avec les six corrections de la review (`../../SPEC.md`, § 13). **Quand les deux existent, la
  planche `C-*` prime.**

| Planche | Taille | État montré |
|---|---|---|
| `V-mobile-390-profil.dc.html` | 390 × 844 | onglet Profil, sombre |
| `V-mobile-390-statut.dc.html` | 390 × 844 | onglet Statut, sombre |
| `V-mobile-390-xp.dc.html` | 390 × 844 | onglet XP, sombre |
| `V-mobile-390-ia.dc.html` | 390 × 844 | onglet IA, sombre |
| `V-mobile-390-recos.dc.html` | 390 × 844 | onglet Recos, sombre |
| `V-mobile-390-profil-clair.dc.html` | 390 × 844 | onglet Profil, clair |
| `V-tablette-834-profil.dc.html` | 834 × 1112 | onglet Profil |
| `V-tablette-834-ia.dc.html` | 834 × 1112 | onglet IA |
| `V-portable-1024.dc.html` | 1024 × 768 | mosaïque |
| `V-desktop-1280.dc.html` | 1280 × 844 | mosaïque, sombre |
| `V-desktop-1280-clair.dc.html` | 1280 × 844 | mosaïque, clair |
| `V-desktop-1280-ia.dc.html` | 1280 × 844 | bloc IA agrandi (page IA) |
| `V-desktop-1280-statut.dc.html` | 1280 × 844 | bloc Statut agrandi |
| `V-grand-1440.dc.html` | 1440 × 900 | mosaïque à la largeur maximale |
| `V-fullhd-1920.dc.html` | 1920 × 1080 | mosaïque plafonnée à 1440 px |
| `V-ultra-3440.dc.html` | 3440 × 1440 | idem, contrôle du plafond |
| `C-mobile-390-statut-clair.dc.html` | 390 × 844 | Statut, clair : rose, étiquettes, en-tête |
| `C-mobile-390-ia-clair.dc.html` | 390 × 844 | IA, clair : mandarine, sans « à relire » |
| `C-mobile-390-recos.dc.html` | 390 × 844 | Recos : flèche dans sa bande, hors du texte |
| `C-mobile-390-a11y.dc.html` | 390 × 844 | panneau d'accessibilité |
| `C-desktop-mosaique.dc.html` | 1280 × 844 | mosaïque, sombre : tuile Statut courte |
| `C-desktop-mosaique-clair.dc.html` | 1280 × 844 | mosaïque, clair |
| `C-portable-mosaique.dc.html` | 1024 × 768 | mosaïque |
| `C-desktop-ia-clair.dc.html` | 1280 × 844 | page IA agrandie, clair |
| `C-desktop-statut.dc.html` | 1280 × 844 | Statut agrandi, colonne latérale |

**C'est une référence, pas du code à importer.** Ces fichiers sont écrits pour le canvas
(balisage `<x-dc>`, `{{trous}}`, `<sc-if>`/`<sc-for>`, classe `DCLogic`, `support.js` absent) et ne
tournent pas hors de lui ; ils chargent Google Fonts, ce que le site ne fait pas (D6). On y lit :

- les styles exacts (attributs `style` en ligne, bloc `<style>` de tête : thèmes, couleurs de
  section, contraste renforcé) ;
- la géométrie des tuiles dans `renderVals()` (colonnes, Statut sous le Profil, hauteurs) ;
- les textes de la page IA et de la section Statut ;
- le comportement du filtre XP, inchangé depuis la v6.

La spécification qui fait foi est `../../SPEC.md`, puis les décisions de `docs/05`. En cas d'écart,
la spec gagne ; une contradiction entre spec et planches remonte à Julien.
