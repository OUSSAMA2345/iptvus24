"use client";

import { useEffect, useRef, useState } from "react";
import { heroCinemaLiving, heroShowcaseCaptions, heroShowcaseMp4, heroShowcaseWebm } from "../assets";
import { useMotionPreference } from "./useMotionPreference";

/**
 * Ambient hero video: a slow Ken Burns montage of the site's own artwork.
 * Decorative (the still image underneath carries the alt text), so it is
 * hidden from assistive tech, paused off-screen / when the tab is hidden,
 * and never autoplays for visitors who prefer reduced motion.
 */
export default function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduced = useMotionPreference();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (reduced) {
      video.pause();
      return;
    }

    let visible = true;
    const play = () => {
      if (visible && !document.hidden) {
        void video.play().catch(() => {});
      }
    };
    const onVisibility = () => {
      if (document.hidden) video.pause();
      else play();
    };

    play();
    document.addEventListener("visibilitychange", onVisibility);

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          if (visible) play();
          else video.pause();
        },
        { rootMargin: "80px" },
      );
      observer.observe(video);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
      video.pause();
    };
  }, [reduced]);

  return (
    <video
      ref={videoRef}
      className={`hero-video ${ready ? "hero-video-ready" : ""}`}
      aria-hidden="true"
      tabIndex={-1}
      muted
      loop
      playsInline
      preload={reduced ? "none" : "metadata"}
      poster={heroCinemaLiving}
      onCanPlay={() => setReady(true)}
      onError={() => setReady(false)}
    >
      <source src={heroShowcaseWebm} type="video/webm" />
      <source src={heroShowcaseMp4} type="video/mp4" />
      <track kind="captions" src={heroShowcaseCaptions} srcLang="en" label="English" />
    </video>
  );
}
