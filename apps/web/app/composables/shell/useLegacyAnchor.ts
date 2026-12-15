import { onMounted } from 'vue';
import { useRoute, useRouter } from '#imports';

import { legacyAnchorTarget } from '../../domain/legacy-anchors.js';

/**
 * Au montage, remplace une ancienne ancre du Statut (lien partagé, D72) par celle du Profil, sans
 * nouvelle entrée d'historique ; chemin et paramètres restent.
 */
export function useLegacyAnchor(): void {
  const route = useRoute();
  const router = useRouter();

  onMounted(() => {
    const target = legacyAnchorTarget(route.hash);
    if (target !== null) void router.replace({ query: route.query, hash: target });
  });
}
