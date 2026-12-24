<script lang="ts">
	import { formatWritingDate } from "#lib/shared/writing.ts";

	interface Props {
		day: string;
	}

	let { day }: Props = $props();
</script>

<time datetime={day}>{formatWritingDate(day)}</time>
