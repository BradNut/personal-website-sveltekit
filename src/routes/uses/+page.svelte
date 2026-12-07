<script lang="ts">
	import { Accordion } from "bits-ui";
	import ExternalLink from "#lib/components/external-link.svelte";
	import Development from "./development.svelte";
	import HardwareAccessories from "./hardware-accessories.svelte";
	import PrivacyHardwareSoftware from "./privacy-hardware-software.svelte";
	import UsesSection from "./uses-section.svelte";
</script>

<div class="uses">
	<div>
		<h1>/Uses</h1>
		<p>
			Inspired by <ExternalLink
				linkData={{ href: "https://wesbos.com", ariaLabel: "Wes Bos' Website" }}
				textData={{ text: "Wes Bos", showIcon: true, location: "left" }}
			/>
			<ExternalLink
				linkData={{
					href: "https://wesbos.com/uses",
					ariaLabel: "Wes Bos' Uses Page",
				}}
				textData={{ text: "/uses", showIcon: true, location: "left" }}
			/> page and <ExternalLink
				linkData={{ href: "https://uses.tech/", ariaLabel: "Uses.tech" }}
				textData={{ text: "Uses.tech", showIcon: true, location: "left" }}
			/>, this is a list of what I use everyday for my work and personal life.
		</p>
	</div>
	<div class="uses-image">
		<!-- A literal src (not an ?enhanced import) lets enhanced-img build width variants from sizes.
		     sizes mirrors main's max-width in routes/+layout.svelte: 85vw, then 60vw from 1600px. -->
		<enhanced:img
			src="#lib/assets/images/Desktop_so_clean.jpg"
			alt="Clean desk with Samsung monitor and Ducky Keyboard"
			sizes="(min-width: 1600px) 60vw, 85vw"
			fetchpriority="high"
			loading="eager"
		/>
	</div>
	<Accordion.Root
		type="multiple"
		value={["hardware", "development", "privacy"]}
	>
		<UsesSection title="Hardware & Accessories" value="hardware">
			<HardwareAccessories />
		</UsesSection>
		<UsesSection
			title="Development"
			value="development"
			id="uses-development"
		>
			<Development />
		</UsesSection>
		<UsesSection
			title="Privacy Hardware and Software"
			value="privacy"
			id="uses-privacy-hardware-software"
		>
			<PrivacyHardwareSoftware />
		</UsesSection>
	</Accordion.Root>
</div>

<style lang="postcss">
	.uses {
		display: grid;
		gap: 2rem;
	}

	:global(.uses-image img) {
		height: auto;
		margin-left: auto;
		margin-right: auto;
	}

	p {
		margin: 1rem;
	}
</style>
