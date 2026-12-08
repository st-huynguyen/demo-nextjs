import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

// The app relies on these settings: pages are rendered under Cache Components with
// partial prefetching, and Tailwind CSS runs through the Turbopack loader (there is
// no PostCSS config).
describe("next.config", () => {
  it("turns on Cache Components and partial prefetching", () => {
    expect(nextConfig.cacheComponents).toBe(true);
    expect(nextConfig.partialPrefetching).toBe(true);
  });

  it("runs Tailwind CSS through the Turbopack loader on CSS files", () => {
    expect(nextConfig.turbopack?.rules?.["*.css"]).toEqual({
      loaders: ["@tailwindcss/turbopack"],
      as: "*.css",
    });
  });
});
