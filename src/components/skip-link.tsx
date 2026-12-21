"use client";

export function SkipLink() {
  return (
    <a
      href="#main"
      className="skip-link"
      onClick={(event) => {
        // Next can retain the previous route in a hidden Activity.
        const main = Array.from(document.querySelectorAll("main")).find(
          (element) => element.getClientRects().length,
        );
        if (!main) return;
        event.preventDefault();
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
        main.scrollIntoView({ block: "start" });
      }}
    >
      Skip to main content
    </a>
  );
}
