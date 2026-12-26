<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import ArticlesSkeleton from "./articles-skeleton.svelte";

  const { Story } = defineMeta({
    title: "Components/ArticlesSkeleton",
    component: ArticlesSkeleton,
    tags: ["autodocs"],
    args: { count: 6, classes: [] },
  });
</script>

<Story name="Default" />
