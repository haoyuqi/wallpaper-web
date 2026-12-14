<script setup lang="ts">
import { useLocalization } from "../i18n";
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { thumbHashToDataUrl } from "../services/thumbhash";
const { t } = useLocalization();
const props = withDefaults(
  defineProps<{
    src: string;
    alt: string;
    kind?: "hero" | "card" | "viewer";
    thumbHash?: string | null;
    deferred?: boolean;
  }>(),
  { kind: "card", thumbHash: null, deferred: false },
);
const emit = defineEmits<{ settled: [] }>();
const image = ref<HTMLImageElement>();
const state = ref<"loading" | "loaded" | "error">("loading");
const attempt = ref(0);
const placeholder = computed(() => (props.thumbHash ? thumbHashToDataUrl(props.thumbHash) : null));
function markLoaded() {
  state.value = "loaded";
  emit("settled");
}
function markError() {
  state.value = "error";
  emit("settled");
}
function cached() {
  if (!props.deferred && image.value?.complete && image.value.naturalWidth > 0) markLoaded();
}
function retry() {
  state.value = "loading";
  attempt.value++;
}
watch(
  () => props.src,
  async () => {
    retry();
    await nextTick();
    cached();
  },
);
watch(
  () => props.deferred,
  async (deferred) => {
    if (!deferred) {
      await nextTick();
      cached();
    }
  },
);
onMounted(cached);
</script>
<template>
  <div class="photo" :class="`photo-${kind}`" :aria-busy="state === 'loading'">
    <img
      v-if="placeholder && state !== 'error'"
      class="photo-placeholder"
      :class="{ hidden: state === 'loaded' }"
      :src="placeholder"
      alt=""
      aria-hidden="true"
    />
    <img
      ref="image"
      :key="attempt"
      :src="deferred ? undefined : src"
      :alt="alt"
      :loading="kind === 'card' ? 'lazy' : 'eager'"
      :fetchpriority="kind === 'hero' ? 'high' : 'auto'"
      decoding="async"
      width="1920"
      height="1080"
      :class="{ unloaded: state !== 'loaded' }"
      @load="markLoaded"
      @error="markError"
    />
    <div
      v-if="state === 'error' || (state === 'loading' && (!placeholder || kind === 'viewer'))"
      class="photo-feedback"
      :role="kind === 'viewer' ? 'status' : undefined"
    >
      <p>
        {{
          state === "loading"
            ? t("image.loading")
            : kind === "viewer"
              ? t("image.unavailable")
              : t("image.previewUnavailable")
        }}
      </p>
      <button
        v-if="state === 'error' && kind === 'viewer'"
        class="image-retry stage-button"
        type="button"
        @click="retry"
      >
        {{ t("image.retry") }}
      </button>
    </div>
  </div>
</template>
