// Citation de l'aperçu Recos (D76, SPEC v8 § V8-5) : une donnée, pas un texte. Elle désigne la
// recommandation (`slug` du contrat) et le paragraphe montrés dans la colonne latérale ; le texte est
// celui que l'API sert (`previewQuote` de `domain/previews.ts`, appelé par la page d'accueil), avec un
// repli sur le premier paragraphe de la première recommandation si la désignation ne trouve rien.
// Planches v8 : « Cette mission a été un gros succès pour Contentsquare. », dernier paragraphe de la
// recommandation `alexis-coudeyras`. Le contrat n'a pas de champ pour cette désignation : le jour où
// l'API en sert un, il remplace cette constante.
import { type QuoteChoice } from '../domain/previews.js';

export const RECOMMENDATION_PREVIEW: QuoteChoice = { slug: 'alexis-coudeyras', paragraph: 5 };
