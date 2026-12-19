# Préloader « carrés » : maquettes du 14 déc. 2026 (D83)

Provenance : canvas claude.ai « Squelettes et préloaders — Site perso V3 », page « Préloader en
carrés », validée par Julien le 14 déc. 2026 ; copie des composants déposée dans le projet claude.ai
(`preloader-2026-12-14/`), versée telle quelle par le lot 139 (carte Trello « [Front] Préloader
« carrés » : la navigation se divise et se pose en fenêtres », dont la description est la
spécification). Fichiers copiés octet pour octet dans `source/`, jamais reformatés (dossier exclu de
Prettier et d'ESLint) :

| Fichier | SHA-256 |
| --- | --- |
| `source/Pre-hd.dc.html` | `7d49c2890b5a69b0c7062fa25aa80b078faeafd68380398ede8a5dd103c28558` |
| `source/Pre-mobile.dc.html` | `c61bf1dc94e90caab55f58ac4234bb78b92b7c9cf1596b69b2c11cbf090dd716` |
| `source/LISEZMOI.md` | `2cab6eda829cb926a54a3b29a2baf41d694ad44d11d69b8c5aff57ee0969ee5d` |

Vérification : `sha256sum apps/web/design/handoff-v8/preloader/source/*`.

Ce sont des planches au format du canvas (`.dc.html`, elles importent les planches v8 `S-*.dc.html`) :
leurs `@keyframes` donnent la chorégraphie, les couleurs et des positions cibles mesurées sur les
planches v8, en boucle de 4,8 s. L'implémentation (`app/domain/preloader.ts`,
`app/components/base/Preloader.vue`) calcule les cibles depuis le DOM, dure environ 1,5 s et ne
reprend pas le rebond d'arrivée refusé par Julien (D83, docs/05).

## Sauts élastiques (19 déc. 2026, carte Trello 184)

Version finale validée par Julien le 19 déc. 2026 à 16 h 13 (canvas « Squelettes et préloaders »,
pages « Sauts élastiques (19 déc.) » et « Pastilles à la fin », option néon). Copie du projet
claude.ai (`preloader-2026-12-19/`), versée octet pour octet dans `elastique/` ; `gen2.py` fait foi
pour les valeurs des `@keyframes`. Elle révise D83 (docs/05) : sauts, envol vers les fenêtres et
apparition des pastilles.

| Fichier | SHA-256 |
| --- | --- |
| `elastique/Elas-hd.dc.html` | `004e2611e042524e3f06d6da32446ae9593bd4b0a20a1b77dbdfba2a6b10392a` |
| `elastique/Elas-mobile.dc.html` | `205a24a66b743189ba4f56b56a47f218a1412849ebdc17cbfad4a76072ba0f04` |
| `elastique/LISEZMOI.md` | `43bc2694ce66884003ac44167e475de5a894e6fc6193468023f9c4761228da57` |
| `elastique/apercu-filet.png` | `0c077b6c932a980d90c08dd49deb39ca17c82a948838762dc4b990e938c13c0b` |
| `elastique/gen2.py` | `82da314e4071ed568c106f62fc9e53c3d622f4708bf56b39542b59167dff9441` |

Vérification : `sha256sum apps/web/design/handoff-v8/preloader/elastique/*`.
