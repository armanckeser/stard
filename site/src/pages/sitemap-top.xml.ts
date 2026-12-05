import { alternativesPages } from "../../../scripts/alternatives/pages.ts";
import { urlset } from "../sitemap";

// The pages most worth indexing first: a short list Search Console can watch.
export const GET = () => urlset(alternativesPages().top);
