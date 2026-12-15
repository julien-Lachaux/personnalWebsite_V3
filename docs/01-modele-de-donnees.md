# Modèle de données V3

Décisions (18 novembre 2026) : pas de comptes, pas d'auth, pas d'admin, pas de CRUD. L'API est
en lecture seule, le contenu vit dans des migrations et seeds SQL versionnés. Aucune donnée
personnelle de contact (e-mail, téléphone) en base : le contact est géré par le front. Multilingue FR/EN
dès le départ. Accessibilité complète : toute image a un texte alternatif traduit.

## Principes

- PostgreSQL, SQL explicite (snake_case), pas de magie ORM : le schéma doit se relire tel quel
  depuis Rust (sqlx) sans réinterprétation.
- Contenu et présentation séparés : aucune couleur, décoration, icône de nav ou ordre de menu en
  base. Seul `sort_order` ordonne les listes.
- i18n par tables de traduction `<table>_translations (…_id, locale, …)` avec clé primaire
  composite. Locale `fr` obligatoire, `en` optionnelle avec repli sur `fr` côté API, **par ligne**
  (décision du 19 nov. 2026, RC-7) : si la traduction `en` d'une entité existe, elle est servie entière ;
  sinon la ligne `fr` est servie entière. Jamais de mélange de langues dans une même entité. Une
  traduction `en` d'une entité publiée doit être complète : le seed échoue sinon (même contrôle que
  pour `fr`).
- Chaque entité publiable a `published boolean not null default true` et `sort_order int`.
- Soft delete partout (décision du 19 nov. 2026) : chaque table d'entité porte `deleted_at timestamptz null`,
  distinct de `published` (dépublié = gardé mais non servi ; supprimé = marqué pour nettoyage). Le seed
  marque `deleted_at` quand une entité disparaît des fichiers ; l'API ne sert jamais une ligne marquée ;
  les traductions suivent leur entité. Le nettoyage physique est manuel, par des commandes `db:*`
  (lister, purger au-delà d'un délai, avec confirmation), jamais automatique.
- Méthode non déclarée sur une route existante : `405` problem+json avec en-tête `Allow` (décision du
  19 nov. 2026), produit par l'API elle-même. `X-Frame-Options: DENY` côté API.
- `slug` unique et stable sur chaque entité : c'est la clé naturelle d'upsert des seeds.
- Images : chemins relatifs vers des fichiers statiques servis par le front (`/images/...`),
  jamais de binaire en base. Le texte alternatif est traduit.
- Pas de HTML en base. Texte brut ou Markdown léger (à trancher au moment du design), rendu par le front.
- Contenu structuré lu d'un bloc par une seule page (page IA, brief back-007, 10 déc. 2026) : une colonne
  `jsonb` de la ligne de traduction, dont la forme est un schéma du contrat (clés camelCase), validée par
  l'API à chaque lecture (500 sinon) et par un e2e sur les seeds ; texte brut, jamais de JSON libre.

## Tables

### profile (une seule ligne, id = 1)
| colonne | type | note |
|---|---|---|
| id | smallint PK | toujours 1 |
| first_name, last_name | text | |
| picture_path | text | |
| location | text | « Melun, Île-de-France » |

profile_translations : profile_id, locale, title (« Ingénieur en IA »), picture_alt, et les champs
du design v6 (brief back-001, BF-1, 20 nov. 2026), tous `not null` et non vides : title_badge, taglines `text[]`
(au moins une accroche, aucune vide), intro, mission, current_activity, seeking_format, seeking_location,
seeking_availability, cv_path (chemin relatif à la racine du site, ex. `/cv/CV-Julien-Lachaux-FR.pdf`). Les anciennes colonnes
headline, bio et availability sont supprimées (migration 0016). seeking_format_short (BF-18, brief back-007,
`not null`, non vide) : format recherché en version courte, ligne de la tuile Statut (« Temps partiel ou
freelance court ») ; le lieu de cette ligne est seeking_location, sans colonne propre. intro est du texte
brut ; ses paragraphes sont séparés par une ligne vide (BF-25).

### social_links
id, slug, kind (`github`, `linkedin`, `website`, …), url, sort_order, published.
social_links_translations : label.

### skill_groups
id, slug, sort_order, published.
skill_groups_translations : name, description.

### skills
id, slug, group_id FK, level smallint (1-5), icon text (slug devicon ou chemin SVG), icon_path text null,
sort_order, published.
skills_translations : name (la plupart sont des noms propres, le `en` est alors identique), main_stack_note
text null (BF-25) : précision affichée à côté de la compétence dans la stack principale (« en cours
d'approfondissement ») ; null = aucune, jamais vide.
main_stack_order smallint null (BF-3) : rang dans la stack principale, `> 0`, unique quand il est renseigné ;
null = hors stack principale.

### experiences
| colonne | type | note |
|---|---|---|
| id, slug | | |
| kind | enum `employment` / `freelance` / `break` / `mentoring` | la pause pro rentre ici |
| company | text null | null pour une pause |
| company_url | text null | |
| logo_path | text null | |
| contract_type | enum `cdi` / `freelance` / `none` null | |
| work_mode | enum `onsite` / `hybrid` / `remote` null | |
| date_start | date | 1er jour du mois |
| date_end | date null | null = en cours |
| sort_order, published | | tri par défaut : date_start desc |

experiences_translations : job_title, location, summary, achievements `text[]`, logo_alt, stack_label
(« Huile de coude » pour la pause).

experience_skills : experience_id, skill_id, sort_order, shown_in_stack boolean not null default true
(PK composite). `shown_in_stack = false` (BF-2) : lien servi mais caché de la stack affichée, utile au filtre
du front.

### projects (ex-réalisations)
id, slug, url, repo_url, image_desktop_path, image_mobile_path, year, sort_order, published.
projects_translations : title, description, image_alt.
project_skills : project_id, skill_id, sort_order.

Détail des projets (BF-27 à BF-29, lot 120, 15 déc. 2026), ajout seul :

| colonne | type | note |
|---|---|---|
| status | enum `in_progress` / `done` | not null, sans défaut |
| started_on | date | not null, 1er jour du mois ; `year` en reprend l'année dans les seeds |
| ended_on | date null | null = « aujourd'hui » ; 1er jour du mois, jamais avant started_on |
| ai_share | enum `agents` / `hand` null | part de l'IA ; null = sans objet |
| stack_labels | `text[]` | not null, `{}` par défaut ; libellés courts non traduits, ordonnés, aucun vide |

projects_translations : short (accroche de tuile), how (comment c'est fait), note, tous nullables et non
vides ; points `text[]` not null, `{}` par défaut, aucun vide. `title` porte le nom, `description` le
pitch. Les pastilles de stack ne sont pas des compétences (d'où `stack_labels`). Les libellés de période et
de lien sont mis en forme par le front : la base et l'API ne servent que des dates. L'ordre d'affichage est
`sort_order`.

### tools
id, slug, url, icon_path, sort_order, published.
tools_translations : name, family (« IDE », « API »…), description.

### resources (ex-favoris)
id, slug, url, group_id FK skill_groups null, picture_path, sort_order, published.
resources_translations : name, description, picture_alt.

### certifications
id, slug, issuer, year smallint, url null, sort_order, published.
certifications_translations : name.

### education
id, slug, institution, year_start smallint, year_end smallint null, url null, sort_order, published.
education_translations : title, description.

### languages
id, slug, code (`fr`, `en`), cefr_level text null (`C1`), sort_order, published.
languages_translations : name, level_label (« langue maternelle », « professionnel »).

### recommendations (BF-4)
id, slug, author_name, recommended_on date, sort_order, published, deleted_at, original_locale `not null`
défaut `fr` (BF-25) : langue d'écriture ; les lignes des autres langues sont des traductions.
recommendations_translations : author_role, relationship, paragraphs `text[]` (au moins un paragraphe, aucun
vide). Tous les textes sont non vides. Recommandations publiques sur LinkedIn : `published = true` (décision
du 19 nov. 2026). Le lien vers la page LinkedIn des recommandations est un social_link (BF-6).
Champ `original` servi (BF-26) : `{ locale, paragraphs }`, la ligne de la langue d'origine, quand la ligne
servie est dans une autre langue ; `null` quand la ligne servie est dans la langue d'origine, et aussi quand
la ligne de la langue d'origine manque (la recommandation reste servie).

### ai_overview (une seule ligne, id = 1, BF-5)
id, deleted_at ; pas de `published` (comme profile).
ai_overview_translations : title, in_product_label, in_product_items `text[]` (au moins un élément, aucun vide),
daily_label, daily_text, tous non vides.
ai_overview_skills : ai_overview_id, skill_id, sort_order (PK composite).

Handoff v7 (brief back-007, BF-20, 10 déc. 2026), colonnes ajoutées à ai_overview_translations, toutes
`not null` : tile_tags `text[]` (au moins un élément, aucun vide), tile_hook_lead, tile_hook_emphasis,
tile_text, tile_button, page_title_lead, page_title_emphasis, page_intro, page_closing_question (non vides),
tile_hook_tail et page_title_tail (vides permis : les trois morceaux d'un texte mis en relief se
concatènent tels quels), page_parts `jsonb` (objet des sept parties de la page IA : method, team,
guardrails, tools, example, level, product ; forme = `AiOverviewPagePartsSchema` du contrat). Pas de
nouvelle table : soft delete de `ai_overview`, repli par ligne entier (tuile, page et parties). title,
in_product_*, daily_* et ai_overview_skills restent servis jusqu'au nettoyage BF-23, qui les supprime.

Page IA v8 (lot 121, BF-31, migration 0023, 15 déc. 2026), une colonne ajoutée à ai_overview_translations :
page_v8 `jsonb not null` (objet portant title, intro, level, method, loops, team, examples, product et
closingQuestion ; forme = `AiOverviewPageV8Schema` du contrat, servie sous `AiOverview.pageV8` avec
BF-32). Changement additif : les colonnes v7 (page_*, page_parts) restent servies jusqu'à un lot de
nettoyage après le lot front ; `tile_text` porte la nouvelle accroche de la tuile. Même repli par ligne.

## Ce qui disparaît de la V2
panels, color_themes (présentation), colonnes github/linkedin/freelance_website du profil
(remplacées par social_links), `description` HTML des expériences (remplacée par summary + achievements).

## Contrat d'API (lecture seule, préfixe `/api/v1`, `?lang=fr|en`, défaut `fr`)
- `GET /profile`, `/social-links`, `/skill-groups` (avec skills imbriqués), `/skills`,
  `/experiences` (avec skills), `/projects`, `/tools`, `/resources`, `/certifications`,
  `/education`, `/languages`, `/recommendations`, `/ai-overview` (BF-4, BF-5 ; `/ai-overview` répond 404 si
  la section est absente, supprimée ou sans traduction `fr`)
- Les compétences (`Skill`, partout où elles sont servies) portent `mainStackOrder` (entier ou `null`) ; les
  compétences d'une expérience portent en plus `shownInStack` (schéma `ExperienceSkill`).
- `GET /cv` : agrégat de tout ce qui précède en un appel (pour la génération statique du front), dont
  `recommendations` et `aiOverview` (`null` si la section est absente)
- `Profile.seekingFormatShort` (BF-18) ; `AiOverview.tile` (étiquettes, accroche en relief, phrase d'appui,
  bouton) et `AiOverview.page` (titre en relief, chapeau, sept parties, appel final), BF-19 ; schémas
  détaillés dans `docs/briefs/back-007-statut-ia.md`. `info.version` reste 1.0.0.
- Pas d'endpoint de contact : le `mailto:` et le lien LinkedIn sont gérés dans le front
  (l'e-mail est une constante de configuration du front, jamais en base).
- `GET /health`
- OpenAPI servi en JSON : c'est le contrat que le portage Rust devra honorer à l'identique.

## Migrations et seeds
- `db/migrations/NNNN_description.sql` écrits à la main, appliqués dans l'ordre par un runner
  minimal (table `schema_migrations`). Drizzle est utilisé pour les requêtes typées, pas pour
  générer le schéma : le schéma Drizzle est dérivé du SQL, pas l'inverse.
- `db/seeds/NNNN_contenu.sql` idempotents (`insert … on conflict (slug) do update`). Le contenu
  du CV (novembre 2026) est le premier seed ; téléphone et e-mail n'y figurent jamais.
