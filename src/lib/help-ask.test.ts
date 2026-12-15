import { describe, expect, it } from "vitest";
import { guideText } from "./help-ask";

describe("guideText", () => {
  it("keeps the article's words, headed by section id", () => {
    const html = `<header>Sign in</header><main><article class="x">
      <section><h2 id="carts" class="a"><svg></svg>Carts and sales</h2>
      <div><p>Tap <strong>Void sale</strong> &amp; it&#x27;s gone.</p>
      <figure><img alt=""><figcaption>A screenshot.</figcaption></figure>
      <ul><li>One</li><li>Two</li></ul></div></section>
      <section><h2 id="faq">Questions</h2><p>Ask.</p></section>
    </article></main><footer>Terms</footer>`;
    const g = guideText(html);
    expect(g.sections).toEqual(["carts", "faq"]);
    expect(g.text).toContain("## [carts] Carts and sales");
    expect(g.text).toContain("Tap Void sale & it's gone.");
    expect(g.text).toContain("## [faq] Questions");
    expect(g.text).not.toMatch(/screenshot|Sign in|Terms|</);
  });
});
