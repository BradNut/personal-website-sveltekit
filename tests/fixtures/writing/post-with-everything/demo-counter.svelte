<script lang="ts">
	let count = $state(0);
</script>

<button type="button" onclick={() => count++}>Clicked {count} times</button>

<style>
	button {
		padding: 1rem 2rem;
		border: 1px solid var(--accentStroke);
		border-radius: var(--borderRadius);
	}
</style>
