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
        // Only defer to native #main navigation while the target streams in.
        // Focusing directly avoids a second history entry on the store.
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
