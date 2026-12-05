import { alternativesPages } from "../../../scripts/alternatives/pages.ts";
import { urlset } from "../sitemap";

export const GET = () => urlset(alternativesPages().sitemap);
