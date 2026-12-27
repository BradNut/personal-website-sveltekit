<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Footer from "./index.svelte";

  const { Story } = defineMeta({
    title: "Components/Footer",
    component: Footer,
    tags: ["autodocs"],
  });
</script>

<Story name="Default" />
