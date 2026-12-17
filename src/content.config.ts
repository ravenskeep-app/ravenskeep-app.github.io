import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { changelogLoader } from './lib/changelog';

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
	/** The release notes, read from GitHub when the site builds. See `src/lib/changelog.ts`. */
	changelog: defineCollection({
		loader: changelogLoader(),
		schema: z.object({
			releases: z.array(
				z.object({ version: z.string(), date: z.string(), url: z.string(), notes: z.string() }),
			),
		}),
	}),
};
