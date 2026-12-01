import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";

import { EASE } from "~/lib/motion";
import { usePhone } from "~/lib/phone";
import { DownloadButton, GithubButton } from "~/parts/site";
import { HeroScene, TOUR_LENGTH } from "~/scenes/hero";

/** How far the page scrolls for each step of the tour, as a share of the screen height. */
const STEP_VH = 150;

export function HeroSection() {
  const tour = useRef<HTMLDivElement>(null);
  const phone = usePhone();
  // The window stays in place while the page scrolls past it; the notes come one by one.
  const { scrollYProgress } = useScroll({ target: tour, offset: ["start start", "end end"] });
  const progress = useTransform(scrollYProgress, (v) => v);

  return (
    <section className="relative">
      <div className="mx-auto flex max-w-[760px] flex-col items-center px-5 pt-32 text-center md:pt-40">
        <motion.img
          src="/app-icon.png"
          alt="MiniMail"
          className="size-28 md:size-36"
          initial={{ opacity: 0, y: 16, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: EASE }}
        />
        <motion.h1
          className="molded molded-face mt-6 text-balance text-[52px] font-bold leading-[0.98] tracking-[-0.03em] md:text-[84px]"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.08, ease: EASE }}
        >
          Email made simple.
        </motion.h1>
        <motion.p
          className="mt-6 max-w-[560px] text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.16, ease: EASE }}
        >
          Everything email needs. Nothing it doesn't.
        </motion.p>
        <motion.div
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.24, ease: EASE }}
        >
          <DownloadButton />
          <GithubButton />
        </motion.div>
        <motion.p
          className="mt-4 text-[13px] text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
        >
          Free and open source · macOS · Gmail, Outlook and any IMAP account
        </motion.p>
      </div>

      <div ref={tour} className="relative mt-6 md:mt-10" style={{ height: `calc(100vh + ${TOUR_LENGTH * STEP_VH}vh)` }}>
        {/* The window is filmed over the whole pinned screen, so zooming in fills the screen with the part. */}
        <motion.div
          className="sticky top-0 h-screen"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.3, ease: EASE }}
        >
          <HeroScene progress={progress} phone={phone} />
        </motion.div>
      </div>
    </section>
  );
}
