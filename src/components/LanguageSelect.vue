<script setup lang="ts">
import { ref } from "vue";
import { locales, useLocalization } from "../i18n";
const { t, locale, setLocale } = useLocalization();
// Chromium reports :focus-visible for a select even after a pointer click, so the
// keyboard focus style would linger after choosing a language with the mouse.
// Track the input modality to show it for keyboard users only.
const pointerFocus = ref(false);
</script>

<template>
  <label
    class="language-select"
    :class="{ 'is-pointer-focus': pointerFocus }"
    for="language-select"
    @pointerdown="pointerFocus = true"
    @keydown="pointerFocus = false"
  >
    <span class="sr-only">{{ t("app.language") }}</span>
    <select
      id="language-select"
      name="language"
      :value="locale"
      @change="setLocale(($event.target as HTMLSelectElement).value)"
      @blur="pointerFocus = false"
    >
      <option v-for="language in locales" :key="language.value" :value="language.value">
        {{ language.label }}
      </option>
    </select>
  </label>
</template>
