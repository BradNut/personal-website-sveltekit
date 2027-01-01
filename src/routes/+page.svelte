<script lang="ts">
	import Articles from "#lib/components/articles.svelte";
	import Bandcamp from "#lib/components/bandcamp.svelte";
	import ExternalLink from "#lib/components/external-link.svelte";
	import CurrentlyReading from "#lib/components/reading/currently-reading.svelte";
	import LatestWriting from "#lib/components/writing/latest-writing.svelte";
	import { READING_PATH } from "#lib/constants/reading.ts";
	import type { Album } from "#lib/types/album.ts";
	import type { Article, ArticlePageLoad } from "#lib/types/article.ts";

	const { data } = $props();
	let albums: Album[] = $derived(data.albums);
	let articlesData: ArticlePageLoad = $derived(data.articlesData);
	let articles: Article[] = $derived(articlesData.articles);
	let totalArticles: number = $derived(articlesData.totalArticles);

	const userNames = {
		github: "BradNut",
		linkedIn: "bradley-shellnut",
		email: "website@bradleyshellnut.com",
	};
</script>

<div class="home">
	<div class="intro">
		<div>
			<h1>Hello! I'm Bradley Shellnut.</h1>
		</div>
		<p>
			I'm a full stack software engineer currently working on Java Spring,
			PostgreSQL, and React / Angular JS.
		</p>
		<p>
			At home you can usually find me learning new things and working with
			SvelteKit, Next.js, and Gatsby.
		</p>
		<p>
			Or you may find me jamming out to music 🎶, hiking ⛰️, making
			<ExternalLink
				linkData={{ href: "https://kindredcocktails.com", ariaLabel: "cocktails" }}
				textData={{ text: "cocktails", showIcon: false }}
			/>
			🍸, or having fun with my cats. 🐈
		</p>
		<p>
			Check me out on
			<ExternalLink
				linkData={{
					href: `https://www.linkedin.com/in/${userNames.linkedIn}`,
					ariaLabel: "LinkedIn",
				}}
				textData={{ text: "LinkedIn", showIcon: false }}
			/>
			,
			<ExternalLink
				linkData={{
					href: `https://www.github.com/${userNames.github}`,
					ariaLabel: "Github",
				}}
				textData={{ text: "Github", showIcon: false }}
			/>
			, or read more <a href="/about">about me</a>.
		</p>
	</div>
	<hr />
	{#if data.latestWriting.length > 0}
		<LatestWriting pieces={data.latestWriting} />
		<hr />
	{/if}
	<div class="social-info">
		<div class="activity">
			<Bandcamp {albums} />
			<!-- Browsers may still hold page data from before the site had books, for up to 12 hours after that release -->
			<CurrentlyReading books={data.currentlyReading ?? []}>
				<p class="more-reading"><a href={READING_PATH}>More on what I'm reading</a></p>
			</CurrentlyReading>
		</div>
		<Articles data={{ articles, totalArticles, compact: true }} />
	</div>
</div>

<style lang="postcss">
	.home {
		display: grid;
		/* A line sits halfway between sections, so the space on both sides of it adds up to the section gap */
		gap: calc(var(--sectionGap) / 2);
	}

	.intro {
		display: grid;
		gap: 1.5rem;
	}

	.social-info {
		display: grid;
		grid-template-columns: 1fr 0.5fr;
		gap: var(--sectionGap) 3rem;
		/* Each column keeps its own height, so a longer one doesn't move the other's heading down */
		align-items: start;

		@media (max-width: 1000px) {
			grid-template-columns: 1fr 0.4fr;
		}

		@media (max-width: 800px) {
			grid-template-columns: 1fr;
		}
	}

	/* The left column: a stack of sections */
	.activity {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--sectionGap);
	}

	.more-reading {
		margin-top: 1rem;
	}
</style>
