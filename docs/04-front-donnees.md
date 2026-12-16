# Données du front V3 : mapping handoff → API

Validé par Julien le 19 novembre 2026 (« on commence comme ça, on itère »). Source du design :
handoff v6 (`SPEC.md`, `data/site-content.json`), copie de travail hors dépôt dans
`../front-handoff-v6/`. Ce document dit d'où le front tire chaque donnée affichée. Les évolutions
du back qu'il implique sont demandées dans `docs/briefs/back-001-donnees-front.md` (tickets BF-*).

## Principes

- Le front lit l'API, jamais `site-content.json` : celui-ci a servi de source pour les seeds et sert
  de base aux fixtures du front (validées contre `@siteperso/contracts`).
- Une seule lecture par langue : `GET /api/v1/cv?lang=fr|en`, au build (génération statique Nuxt).
- Ce qui relève de la présentation (libellés d'interface, noms de fichiers des fenêtres, mise en
  forme des dates, préfixes) vit dans le front (i18n), pas en base (docs/01, « contenu et
  présentation séparés »).
- Slugs : ceux des seeds font foi (`pause-professionnelle`, `wynd-integration`,
  `openclassrooms-mentor`), les `id` du handoff ne servent qu'aux maquettes.

## Profil (BF-1)

| Affiché | Champ handoff | Source API |
|---|---|---|
| « Développeur / full-stack » | `profile.title.line1/line2` | `profile.title` (« Développeur full-stack ») ; la coupure de ligne est de la présentation |
| pastille « senior » | `profile.title.badge` | `profile.titleBadge` (nouveau) |
| 2 accroches | `profile.taglines` | `profile.taglines string[]` (remplace `headline`) |
| mission | `profile.mission` | `profile.mission` (nouveau, remplace `bio` avec `intro`) |
| intro | `profile.intro` | `profile.intro` (nouveau) |
| « en ce moment » | `profile.currently` | `profile.currentActivity` (nouveau) |
| « ce que je recherche » : format, lieu, disponibilité | `profile.lookingFor.*` | `profile.seekingFormat`, `seekingLocation`, `seekingAvailability` (nouveaux, remplacent `availability`) |
| bouton CV PDF | `profile.links.cvPdf` | `profile.cvPath` (nouveau, par langue : `/cv/CV-Julien-Lachaux-FR.pdf`, `/cv/CV-Julien-Lachaux-EN.pdf` (D82), fichiers statiques du front, métadonnées nettoyées) |
| titre et description de la page d'accueil (`<title>`, `og:title`, `meta description`), pas dans les sections | — | `firstName` et `lastName`, réunis en `CvView.name` (« Prénom Nom », `mapName`) ; titre « nom · `profile.title` », description `seo.description` paramétrée par le nom et l'intitulé (initiale en minuscule en cours de phrase, `inlineTitle`) : aucun nom écrit dans les libellés (lot F11, RC-5) |
| non affichés | — | `location` (« Melun »), `picture` : conservés, pas utilisés par le design v6 |

Les textes du handoff font foi sur ceux des seeds actuels.

## Liens (BF-6)

| Affiché | Source |
|---|---|
| bouton LinkedIn | `socialLinks[slug=linkedin]` |
| « Recommandations publiées sur LinkedIn ↗ », « Voir sur LinkedIn » | `socialLinks[slug=linkedin-recommendations]` (nouveau) |
| bouton GitHub | `socialLinks[slug=github]` : absent tant que l'URL n'est pas connue (point ouvert P1) ; le bouton est masqué si le lien manque |
| Lancer l'entretien | `mailto:` construit par le front, adresse en variable de configuration du front (placeholder dans le dépôt) ; pas de formulaire pour l'instant |

## Expériences (BF-2)

| Affiché | Source |
|---|---|
| intitulé | `experiences[].jobTitle` |
| organisation | `company` ; pour `kind = break`, libellé i18n du front (« Projet personnel ») |
| préfixe `@` / `›` | déduit de `kind` (`break` → `›`) |
| période « janv. 2026 – mai 2026 » | `dateStart`, `dateEnd` formatées par `Intl.DateTimeFormat` (fr, en) ; `dateEnd = null` → « aujourd'hui » |
| « Paris, hybride · CDI » | `location` + libellé i18n de `workMode` + libellé i18n de `contractType` (`none` → rien) |
| résumé | `summary` (celui des seeds pour Contentsquare, que le handoff laisse vide) |
| détail en accordéon | `achievements` |
| puces de stack | `skills` où `shownInStack = true`, dans l'ordre ; pour `kind = break`, une puce `stackLabel` (« Huile de coude ») qui ouvre l'easter egg |
| mots-clés cachés du filtre | `skills` où `shownInStack = false` (nouveau champ) |

## Technos et filtre (BF-3)

| Affiché | Source |
|---|---|
| groupes « Toutes les technos (N) » | `skillGroups[]` avec leurs `skills`, N calculé |
| nom d'une techno | `skill.name` (noms courts du design repris dans les seeds) |
| compteur d'XP par techno | calculé par le front à partir de `experiences[].skills` (puces et mots-clés) |
| pointillé, non cliquable | compétence publiée liée à aucune expérience |
| « stack principale » (7) | `skills` où `mainStackOrder != null`, triées par `mainStackOrder` (nouveau champ) |
| non affichés | `level`, `icon`, `iconPath` |

La liste affiche toutes les compétences publiées des seeds (plus que les 25 du design : Elysia.js,
Solid.js, MongoDB, HTML5, CSS figurent dans des stacks et doivent pouvoir filtrer).

## Recommandations (BF-4)

| Affiché | Source |
|---|---|
| auteur | `recommendations[].authorName` |
| rôle | `authorRole` |
| contexte « Responsable direct de Julien · 8 décembre 2025 » | `relationship` + `recommendedOn` formatée par le front |
| citation | `paragraphs string[]`, rendue en `blockquote`, `lang` = `recommendations[].locale` |

Les citations ne sont pas traduites : en `/en`, le repli par ligne sert la ligne `fr`, et le front
pose `lang="fr"` grâce au champ `locale`. Seedées en `published = false` tant que l'accord des
auteurs n'est pas obtenu : la section Recos affiche alors un état vide prévu par le front.

## IA (BF-5, remplacé par « IA, v7 » plus bas)

Tableau du handoff v6, conservé pour l'historique : depuis L105-01, la vue (`mapAi`) ne lit plus ces
champs.

| Affiché | Source |
|---|---|
| titre de la section | `aiOverview.title` |
| « dans le produit · Nopillo, 2026 » + 3 points | `aiOverview.inProductLabel`, `inProductItems` |
| « au quotidien » + texte | `aiOverview.dailyLabel`, `dailyText` |
| tags (Mastra, Développement agentique) | `aiOverview.skills[]` |

Le `[À COMPLÉTER : outils, méthode, exemples]` n'est pas seedé : le contenu viendra de Julien.

## Front uniquement (i18n et configuration)

`meta.handle` (`julien-lachaux`), noms de fichiers des tuiles et fenêtres, libellés de navigation,
lignes de l'easter egg, réglages d'accessibilité (`accessibility.*`), libellés du `mailto:`, lien et
statut de la déclaration d'accessibilité, adresse e-mail (configuration, jamais commitée).

## Handoff v7 (9 déc. 2026, D52 à D62 de docs/05)

Effet des maquettes v7 (`apps/web/design/handoff-v7/SPEC.md`) sur les données. Ce qui suit
complète les tableaux ci-dessus sans les réécrire ; en cas d'écart, cette section prime.

| Affiché | Avant (v6) | v7 |
|---|---|---|
| section Statut (`statut.md`) | — | nouvelle section, cinquième entrée de navigation (D53) |
| pastille « disponible · … » | « ce que je recherche » du Profil | Statut (tableau « Statut » ci-dessous) |
| « ce que je recherche », « en ce moment » | Profil (`seekingFormat`, `seekingLocation`, `currentActivity`) | Statut, bloc agrandi et onglet ; mêmes champs |
| ligne courte de la tuile Statut | — | `profile.seekingFormatShort` (nouveau, BF-18) et `seekingLocation` (tranché le 10 déc. 2026) |
| encadré du Profil | `currentActivity`, `seeking*` | supprimé (D56) : le Profil ne lit plus ces champs |
| tuile et page IA | `aiOverview.title`, `inProduct*`, `daily*`, `skills` | `aiOverview.tile` et `aiOverview.page` (tableau « IA, v7 » ci-dessous, tranché le 10 déc. 2026) ; les anciens champs ne sont plus lus |
| noms de fichiers, libellés des cinq onglets, numéros des parties, sommaire, mention de conformité | front | front (i18n), fr et en |

Décisions de Julien du 10 déc. 2026 (points 2 à 5 de `handoff-v7/DECISIONS-OUVERTES.md`), demandées
au back par `docs/briefs/back-007-statut-ia.md` (BF-18 à BF-23) : contenu de la page IA dans l'API,
ligne courte du Statut servie par un nouveau champ, pas de résultat Nopillo, chiffres de la partie 05
gardés tels quels et datés du 30 nov. 2026. Les textes des planches v7 font foi sur ceux des seeds.

### Statut (BF-18)

Depuis la v8 (D72), il n'y a plus de section ni de tuile Statut : la pastille et un encadré « Statut »
sont affichés dans le Profil. Ce tableau prime sur les lignes « Statut » et sur la ligne « encadré du
Profil » (D56) du tableau v7 ci-dessus.

| Affiché | Source API |
|---|---|
| pastille « disponible · immédiatement » | libellé « disponible · » du front + `profile.seekingAvailability` (seed aligné sur la planche : « immédiatement ») |
| encadré, « ce que je cherche » : format | `profile.seekingFormat` ; la précision entre parenthèses, en retrait, n'a pas de champ propre : le front la découpe dans le texte |
| encadré, « ce que je cherche » : lieu | `profile.seekingLocation` |
| encadré, « ce que je cherche » : phrase | `profile.mission` |
| encadré, « en ce moment » | `profile.currentActivity` |
| non affiché | `profile.seekingFormatShort` (ancienne ligne de la tuile Statut), encore servi par l'API et mappé |
| titres « Statut » (masqué), « ce que je cherche », « en ce moment » | front (i18n, `profile.situation`) |

### IA, v7 (BF-19 à BF-21)

| Affiché | Source API |
|---|---|
| tuile : étiquette « méthode · outils / orchestration multi-agents » | `aiOverview.tile.tags[]`, une ligne par élément |
| tuile : accroche, seconde moitié en couleur | `tile.hook` : `lead + emphasis + tail` concaténés tels quels, `emphasis` en `--ia` |
| tuile : phrase en `--muted` | `tile.text` |
| tuile : bouton « Explorer ma méthode IA » | `tile.button` ; flèche décorative du front |
| page : titre « L'IA, *dans le produit* et au quotidien » | `page.title` (même règle que `tile.hook`) |
| page : chapeau | `page.intro` |
| sommaire : sept pastilles | `page.<partie>.navLabel`, dans l'ordre fixe method, team, guardrails, tools, example, level, product ; numéro et nom du sommaire : front |
| partie : étiquette « 01 · ma méthode », titre `<h3>` | numéro du front + `label` ; `title` |
| 01 méthode | `method.steps[]` (`title`, `text` ; numéro = position), `method.note` |
| 02 équipe d'agents | `team.diagramLabel` (nom accessible du schéma), `lead`, `coordinator`, `agents.title`, `agents.families[]` (`name`, `roles[]`), `checks.title`, `checks.items[]`, `checks.conclusion` (texte en relief), `principles[]` |
| 03 garde-fous | `guardrails.items[]`, `guardrails.note` |
| 04 outils | `tools.groups[]` (`name`, `tools[]` : `title`, `text`) |
| 05 exemple concret | `example.figures[]` (`value`, `text`), `example.highlights[]`, `example.source` (`note`, `linkLabel`, `url` du dépôt) ; relevé du 30 nov. 2026, dans les textes, sans mise à jour automatique |
| 06 niveau | `level.scaleLabel` (nom de la liste), `levels[]`, `currentLevel` (rang marqué, `aria-current`), `currentLabel`, `nextLabel` (niveau suivant), `nextTitle`, `nextSteps[]`, `note` |
| 07 dans le produit | `product.items[]` (`meta`, `title`, `text`), `product.note` ; aucun résultat Nopillo (décision 3) |
| appel final | `page.closingQuestion` ; bouton « Lancer l'entretien » et `mailto:` : front |

Un `AiEntry` (`title`, `text`) se rend « **titre** texte ». `aiOverview: null` garde l'état prévu par
le front quand la section est absente (placeholder D27, D28).

### Vue du front (L105-01)

`mapCv` (`apps/web/app/data/map-cv.ts`) produit `CvView` ; types dans `data/cv-view.ts`, repris par
`components/profile/profile-view.ts` et `composables/ai/ai-view.ts` pour les composants (D37).

| Vue | Mapping | Monté par `HomePage` |
|---|---|---|
| `profile: ProfileView` | `mapProfile` : titre, accroches, mission, intro, `cvPath` ; plus de `currently` ni de `lookingFor` (D56) | `ProfileSection` |
| `status: StatusView` | `mapStatus(profile)` : `availability` ← `seekingAvailability`, `formatShort` ← `seekingFormatShort`, `format` ← `seekingFormat`, `location` ← `seekingLocation`, `currently` ← `currentActivity` | `ProfileSection` : pastille (`StatusPill`) et encadré Statut (`ProfileSituation`) ; `formatShort` n'est pas affiché |
| `ai: AiOverviewView \| null` | `mapAi` : `{ tile, page }` de `aiOverview`, servis tels quels ; `null` si `aiOverview` est nul | `AiTile` dans la tuile (schéma masqué en colonne latérale), `AiPage` dans la tuile agrandie et l'onglet ; « Explorer » agrandit la tuile ou active l'onglet IA ; `null` : `AiPlaceholder` (D27, D28) dans la tuile et l'onglet, jamais vide |

Le choix entre version courte et complète vient du slot de la coquille (`SectionSlotProps` :
`expanded`, `side`, `open`), y compris avant le montage et dans le clone mesuré par `TileGrid`.

## Hors design v6 (rien à faire)

`projects`, `tools`, `resources`, `certifications`, `education`, `languages` restent servis par
l'API et ne sont pas affichés. La cinquième entrée de navigation pourra en accueillir plus tard.
