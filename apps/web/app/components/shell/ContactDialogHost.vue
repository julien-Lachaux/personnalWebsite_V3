<script setup lang="ts">
// Emplacement de la fiche `contact.sh` (D87) : rien tant qu'elle n'est pas chargée (rendu statique
// compris), puis la fiche, fermée ou ouverte selon le bouton cliqué (useContactDialog).
import { useContactDialog } from '../../composables/shell/useContactDialog.js';

withDefaults(defineProps<{ linkedin?: string | null | undefined }>(), { linkedin: null });

const { dialog } = useContactDialog();
</script>

<template>
  <component :is="dialog" v-if="dialog" :linkedin="linkedin" />
</template>
