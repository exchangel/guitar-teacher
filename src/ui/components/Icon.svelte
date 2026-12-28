<script lang="ts">
  let { name }: { name: 'today' | 'rhythm' | 'songs' | 'ear' | 'more' } = $props();
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
  {#if name === 'today'}
    <circle cx="12" cy="12" r="4.2" /><path
      d="M12 3V5M12 19V21M3 12H5M19 12H21M5.6 5.6L7 7M17 17L18.4 18.4M5.6 18.4L7 17M17 7L18.4 5.6"
    />
  {:else if name === 'rhythm'}
    <path d="M8 20L10.5 4H13.5L16 20ZM12 16L18.5 8" />
  {:else if name === 'songs'}
    <circle cx="7.5" cy="17.5" r="2.8" /><circle cx="17" cy="15.5" r="2.8" /><path
      d="M10.3 17.5V6L19.8 4V15.5"
    />
  {:else if name === 'ear'}
    <path
      d="M7 9.5A5.2 5.2 0 0 1 17.4 9.5C17.4 13.5 13.6 13.8 13.6 17.4A3 3 0 0 1 8 18.8M10 10A2.2 2.2 0 0 1 14.4 10C14.4 11.8 12 12 12 13.8"
    />
  {:else}
    <path d="M5 12H5.010M12 12H12.010M19 12H19.010" stroke-width="3.200" />
  {/if}
</svg>
