// Données du Profil que `ProfileSection` reçoit en plus de `ProfileView` (SPEC v8 V8-1 et V8-4) : l'encadré
// Statut (`StatusView`, déjà dans la langue de la page), les paragraphes du parcours et la stack
// (`StackItemView`, `CvView.stack`). Jamais le contrat ; les libellés (titres, « en cours
// d'approfondissement ») sont ceux de `profile.json`.
export type { StackItemView, StatusView } from '../../data/cv-view.js';
