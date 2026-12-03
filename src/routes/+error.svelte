<script lang="ts">
	import { getErrorPageContent } from "#lib/shared/error-page-content.ts";
	import { page } from "$app/state";

	let content = $derived(getErrorPageContent(page.status, page.error?.message));
</script>

<h1>{content.heading}</h1>
<p>{content.message}</p>
<p><a href="/">Go back home</a></p>
