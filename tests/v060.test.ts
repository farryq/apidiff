import { describe, expect, it } from "vitest";
import { buildDemoSpecs, diffOpenApiSpecs, recommendSemverBump } from "../src/index.js";

describe("apidiff v0.6.0 recommendSemverBump", () => {
  it("recommends major for breaking changes and none for identical specs", () => {
    const { oldSpec, newSpec } = buildDemoSpecs();
    const breakingReport = diffOpenApiSpecs(oldSpec, newSpec);
    expect(recommendSemverBump(breakingReport).bump).toBe("major");

    const sameReport = diffOpenApiSpecs(oldSpec, oldSpec);
    expect(recommendSemverBump(sameReport).bump).toBe("none");
  });
});
