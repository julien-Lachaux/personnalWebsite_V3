# Passage au code — site perso V3, handoff v7

Dossier de passage des maquettes v7 (canvas « Site perso V3 — Mosaïque ») vers le code. Il complète
le handoff v6 (`../handoff-v6/`), qui reste la référence pour tout ce que la v7 ne change pas.

Sources : page **« Validé — à développer »** (planches `V-*`, validées par Julien le 1er déc. 2026)
et page **« Corrections review V6 »** (planches `C-*`, 9 déc. 2026). Les `C-*` priment quand les
deux existent. Versé dans le dépôt le 9 déc. 2026 (lot 95, ticket L95-01).

| Fichier | Contenu |
|---|---|
| `SPEC.md` | spec mise à jour : cinq sections, couleurs de section, Statut, page IA, mise en page, corrections du 9 déc. ; un paragraphe citable par évolution (§ 14 : cartes → paragraphes) |
| `design-tokens.json` | toutes les valeurs relevées dans les planches `C-desktop-mosaique*` : thèmes sombre et clair, contraste renforcé, couleurs Statut (`hl-*`) et IA (`ia-*`), teintes OKLCH, tailles et animations nouvelles |
| `tokens.css` | les mêmes couleurs et constantes en variables CSS |
| `COMPOSANTS.md` | changements du découpage en composants |
| `DECISIONS-OUVERTES.md` | questions non tranchées (carte « réponses de Julien ») et écarts relevés |
| `design/reference/` | les 25 sources `.dc.html` (`V-*` et `C-*`), versées telles quelles, et leur index `LISEZMOI.md` |

**Pas de captures PNG.** Ce lot ne demande aucun navigateur : les planches sont versées en source,
sans export. Une capture se fait au besoin en ouvrant la planche dans le canvas (bouton Play) ; une
future régression visuelle prendra le site généré pour référence (D46).

Pas de `data/site-content.json` v7 : le contenu vient de l'API ou des fixtures (`docs/04`) ; les
textes nouveaux (Statut, page IA) sont lisibles dans les planches, et leur source est un point
ouvert.

Le bilan IA du 30 nov. 2026, présent dans le canvas, n'est pas versé : il ne fait pas partie du site.

Ordre de lecture conseillé : `SPEC.md`, puis `design/reference/LISEZMOI.md` et les planches `C-*`,
puis `COMPOSANTS.md` et `DECISIONS-OUVERTES.md`. Les décisions D52 à D62 de
`docs/05-front-organisation.md` portent cette version. Que les décisions D9 à D51 priment sur les
planches est une **règle provisoire** en attendant Julien (`DECISIONS-OUVERTES.md`, point 11),
avec une exception : D60 remplace D29 pour l'en-tête mobile.

Données personnelles : planches vérifiées avant versement, aucune adresse e-mail, aucun numéro de
téléphone, aucun lien `mailto:` ou `tel:` ; seuls des liens publics (profil LinkedIn, dépôt GitHub)
y figurent.
