import { motion } from "motion/react";

import { EASE } from "~/lib/motion";
import { usePhone } from "~/lib/phone";
import { DemoWindow } from "~/scenes/demo-window";
import { DownloadButton, GithubButton, Reveal } from "~/parts/site";

export function HeroSection() {
  // The window is too small to read or tap on a phone, so there the video is the whole show.
  const phone = usePhone();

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

      {/* The promo video comes first. It never starts by itself (it has music). */}
      <div className="mx-auto mt-12 max-w-[1000px] px-5 md:mt-16">
        <Reveal className="plate-1 corner-squircle overflow-hidden rounded-[22px] p-2 md:rounded-[28px] md:p-3">
          <video
            className="corner-squircle aspect-video w-full rounded-[14px] bg-black md:rounded-[18px]"
            src="/minimail-video.mp4"
            poster="/minimail-video-poster.jpg"
            controls
            playsInline
            preload="none"
            aria-label="MiniMail in two minutes"
          />
        </Reveal>
      </div>

      {/* Then the app itself, to try. */}
      {!phone && (
        <div className="mt-12 pb-20 md:mt-16 md:pb-28">
          <DemoWindow />
        </div>
      )}
    </section>
  );
}
