<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Tag from "./tag.svelte";

  const { Story } = defineMeta({
    title: "Components/Tag",
    component: Tag,
    tags: ["autodocs"],
    args: { name: "JavaScript" },
    argTypes: { name: { control: "text" } },
  });
</script>

<Story name="Default" />
