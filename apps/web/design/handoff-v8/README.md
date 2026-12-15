# Passage au code — site perso V3, handoff v8

Dossier de passage des maquettes v8 (canvas « Site perso V3 — Mosaïque ») vers le code. La v8 est un
**delta** : elle complète le handoff v7 (`../handoff-v7/`), qui reste la référence pour tout ce que
la v8 ne change pas, et, à travers lui, le handoff v6 (`../handoff-v6/`).

Source : page **« Bilingue — sélecteur de langue »** du canvas (4 planches `S-*`, 14 déc. 2026),
alignée sur le profil LinkedIn de Julien relu le même jour ; elle prime sur les pages « Profil
fusionné + Projets », « Sombre et clair » et « English » du même jour, non versées. Décisions de
Julien du 14 déc. 2026. Planches versées le 14 déc. 2026 (commit `89d9d48`) ; spec et décisions
ouvertes rédigées dans le lot 130 (ticket L130-01).

| Fichier | Contenu |
|---|---|
| `SPEC.md` | delta par rapport à la spec v7 : un paragraphe citable par évolution (`V8-1` à `V8-10`), textes FR et EN relevés dans les planches |
| `DECISIONS-OUVERTES.md` | écarts relevés entre les planches, le code actuel, le handoff v7, `docs/04`, `docs/05` et les décisions existantes ; **aucun n'est tranché** |
| `design/reference/` | les 4 sources `.dc.html`, versées telles quelles, et leur index `LISEZMOI.md` (empreintes SHA-256) |

**Pas de captures PNG**, **pas de `tokens.css` ni de `design-tokens.json`** : les planches ne
changent aucune valeur de couleur par rapport au site actuel (`DECISIONS-OUVERTES.md`, point 14,
pour un nom de variable différent). Une capture se fait au besoin en ouvrant la planche dans le
canvas ; chaque planche démarre en français et son bouton FR / EN bascule tous les textes.

Pas de `data/site-content.json` v8 : le contenu vient de l'API ou des fixtures (`docs/04`) ; les
textes nouveaux (profil, Projets, page IA, traductions des recommandations) sont relevés dans
`SPEC.md`, et leur source dans les données est un point ouvert.

Ordre de lecture conseillé : `SPEC.md`, puis `design/reference/LISEZMOI.md` et les planches
(bureau `S-fullhd-1920-*`, mobile `S-mobile-390-*`), puis `DECISIONS-OUVERTES.md`. Pour ce que la
v8 ne cite pas : `../handoff-v7/SPEC.md`, puis `../handoff-v6/SPEC.md`. Les décisions D72 à D81 de
`docs/05-front-organisation.md` portent cette version.

Tailles d'écran : les planches ne dessinent que le bureau 1920 × 1080 et le mobile 390 × 844. Le
petit portable (1024–1199 px), la tablette (768–1023 px) et les grands écrans suivent la v7, adaptée
aux évolutions ci-dessous ; ce qui n'en découle pas directement est un point ouvert.

Données personnelles : planches vérifiées avant versement (`design/reference/LISEZMOI.md`), aucune
adresse e-mail, aucun numéro de téléphone ; seuls des liens publics (profil LinkedIn, dépôts GitHub)
y figurent.
