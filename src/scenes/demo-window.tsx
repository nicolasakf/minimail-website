/**
 * The interactive demo: MiniMail's own interface, running in a frame on invented mail. It is the app's web demo
 * (built by `npm run sync-demo` into public/demo), so it looks and behaves exactly like the app: hover and context
 * menus, opening conversations, the views, the folder keys, search, compose and settings. Nothing in it leaves the page.
 */
import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";

import { Reveal } from "~/parts/site";
import { Stage } from "~/parts/stage";
import { TrafficLights, WINDOW_SHADOW } from "~/parts/window";

/** The size the app's window is drawn at; it shrinks to fit narrower columns and is never enlarged. */
const WIDTH = 1240;
const HEIGHT = 760;
/** A file, not the folder: the dev server answers a folder with the site's own page. */
const DEMO_URL = "/demo/index.html";

/** How long to wait for the app to draw before showing the frame anyway. */
const SHOW_ANYWAY_MS = 4000;

/**
 * A wheel over the frame scrolls the page, not the app's list, until the reader clicks into the demo (and again after
 * the pointer leaves it). Otherwise a reader scrolling down the page would get stuck on the list under the pointer.
 * Hovering and clicking work from the start.
 */
function holdPageScroll(doc: Document | null | undefined) {
  if (!doc) return;
  let engaged = false;
  doc.addEventListener("pointerdown", () => (engaged = true));
  doc.documentElement.addEventListener("mouseleave", () => (engaged = false));
  doc.addEventListener(
    "wheel",
    (event) => {
      if (engaged || event.ctrlKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      // The page smooth-scrolls by default; a wheel tick must move it at once.
      window.scrollBy({ top: event.deltaY * unit, left: event.deltaX * unit, behavior: "instant" });
    },
    { passive: false },
  );
}

export function DemoWindow() {
  const frame = useRef<HTMLIFrameElement>(null);
  const near = useRef<HTMLDivElement>(null);
  // The app (a megabyte of script) loads only when the reader is close to it, and shows once it has drawn.
  const close = useInView(near, { once: true, margin: "300px 0px" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!close) return;
    try {
      // The demo follows the system's light or dark; the site is always light, so the demo is too.
      localStorage.setItem("theme", "light");
    } catch {
      // expected: storage can be blocked by the browser; the demo then follows the system's color mode.
    }
  }, [close]);

  const reveal = () => {
    holdPageScroll(frame.current?.contentDocument);
    // The app draws a moment after its page loads: wait for its first content so no empty frame shows.
    const started = performance.now();
    const check = () => {
      const root = frame.current?.contentDocument?.getElementById("root");
      if (root && root.childElementCount > 0) setReady(true);
      else if (performance.now() - started > SHOW_ANYWAY_MS) setReady(true);
      else window.setTimeout(check, 60);
    };
    check();
  };

  return (
    <div ref={near} className="mx-auto max-w-[1240px] px-5">
      <Reveal>
        <Stage width={WIDTH} height={HEIGHT}>
          <div className="plastic corner-squircle absolute inset-0 overflow-hidden rounded-[22px]" style={{ boxShadow: WINDOW_SHADOW }}>
            {close && (
              <iframe
                ref={frame}
                title="MiniMail, the real interface on invented mail. Click around."
                src={DEMO_URL}
                onLoad={reveal}
                className="absolute inset-0 size-full border-0 transition-opacity duration-500"
                style={{ opacity: ready ? 1 : 0 }}
              />
            )}
            {/* The app's window has its traffic lights; the browser has none to give the frame. */}
            <TrafficLights className="pointer-events-none" />
          </div>
        </Stage>
      </Reveal>
    </div>
  );
}
