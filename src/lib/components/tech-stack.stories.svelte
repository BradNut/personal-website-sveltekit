<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import TechStack from "./tech-stack.svelte";

  const { Story } = defineMeta({
    title: "Components/TechStack",
    component: TechStack,
    tags: ["autodocs"],
  });
</script>

<Story name="Default" />
