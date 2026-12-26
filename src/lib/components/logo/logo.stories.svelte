<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Logo from "./index.svelte";

  const { Story } = defineMeta({
    title: "Components/Logo",
    component: Logo,
    tags: ["autodocs"],
  });
</script>

<Story name="Default" />
