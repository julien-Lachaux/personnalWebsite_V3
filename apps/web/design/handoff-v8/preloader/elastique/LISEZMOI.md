# Préloader « sauts élastiques » : maquettes du 19 déc. 2026 (version finale : variante B, envol depuis le 3e saut, pastilles néon ; carte Trello 184)

Canvas « Squelettes et préloaders — Site perso V3 », page « Sauts élastiques (19 déc.) ».

- `Elas-hd.dc.html`, `Elas-mobile.dc.html` : composants, props `theme` (sombre | clair) et `forme`
  (`a` = carré au sol, cercle en l'air ; `b` = cercle au sol, carré en l'air).
- `gen2.py` : générateur des @keyframes (trajectoire en parabole, étirement selon la vitesse,
  rebond amorti à l'atterrissage), échantillonnés toutes les 30 ms.
- Trois sauts (le 2e divise les carrés, le 3e en vague décalée de 30 ms), puis la suite du préloader
  du 14 déc. inchangée. Environ 3,9 s jusqu'à la fin du fondu.
Aucune donnée personnelle.

Version finale (19 déc., 16 h 13) : props `forme=b` (cercle au sol, carré en l'air) et `pastilles=neon`
(par défaut dans les composants). Au 3e saut, envol vers les fenêtres sans atterrissage (chute avec gravité
vers le bas, petits arcs), puis les pastilles « disponible » et « senior » s'allument comme un néon.
