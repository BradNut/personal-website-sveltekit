<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Nav from "./index.svelte";

  const { Story } = defineMeta({
    title: "Components/Nav",
    component: Nav,
    tags: ["autodocs"],
  });
</script>

<Story name="Default" />
