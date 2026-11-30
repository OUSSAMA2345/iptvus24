"use client";

import { useRef, useState } from "react";
import {
  devicesEcosystem,
  heroCinemaLiving,
  heroShowcaseCaptions,
  heroShowcaseMp4,
  heroShowcaseWebm,
  howItWorksCaptions,
  howItWorksMp4,
  howItWorksWebm,
} from "../assets";
import { Icon, SectionHead } from "./ui";

type ShowcaseVideo = {
  id: string;
  title: string;
  description: string;
  duration: string;
  mp4: string;
  webm: string;
  captions: string;
  poster: string;
  label: string;
};

const videos: ShowcaseVideo[] = [
  {
    id: "tour",
    title: "Cinematic tour",
    description: "A 12-second tour of the living room, stadium and device lineup.",
    duration: "0:12",
    mp4: heroShowcaseMp4,
    webm: heroShowcaseWebm,
    captions: heroShowcaseCaptions,
    poster: heroCinemaLiving,
    label: "Cinematic tour video",
  },
  {
    id: "how-it-works",
    title: "How it works — 3 steps",
    description: "Check your device, review the instructions, then enjoy streaming.",
    duration: "0:15",
    mp4: howItWorksMp4,
    webm: howItWorksWebm,
    captions: howItWorksCaptions,
    poster: devicesEcosystem,
    label: "How it works video",
  },
];

const steps = [
  { number: "01", title: "Check your device", text: "Confirm your TV, Firestick or box model first." },
  { number: "02", title: "Review the instructions", text: "Ask support which app fits your device before you order." },
  { number: "03", title: "Enjoy streaming", text: "Follow your order steps — never share credentials publicly." },
];

export default function VideoShowcase() {
  const [activeId, setActiveId] = useState(videos[0]!.id);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const active = videos.find((v) => v.id === activeId) ?? videos[0]!;

  function selectVideo(id: string) {
    setActiveId(id);
    setPlaying(false);
  }

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }

  return (
    <section id="video" aria-labelledby="video-heading" className="video-showcase scroll-mt-28 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHead
          eyebrow="Watch it in action"
          title={<>See streaming, <span className="text-brand">before you start.</span></>}
          sub="Press play and watch a short tour of the service — then check the three steps that lead to a smooth setup on your device."
        />

        <div className="video-stage mt-10">
          <div className="video-player-wrap">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-[32px] bg-gradient-to-tr from-brand/25 via-cyan/15 to-transparent blur-2xl"
            />
            <div className="video-player relative overflow-hidden rounded-[28px] border border-white/15 bg-[#091526] shadow-[0_28px_80px_rgba(0,0,0,0.45)]">
              <video
                ref={videoRef}
                key={active.id}
                className="aspect-video w-full object-cover"
                controls
                playsInline
                preload="metadata"
                poster={active.poster}
                aria-label={active.label}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
              >
                <source src={active.webm} type="video/webm" />
                <source src={active.mp4} type="video/mp4" />
                <track kind="captions" src={active.captions} srcLang="en" label="English" default />
                Your browser does not support embedded video.{" "}
                <a href={active.mp4}>Download the video</a>.
              </video>

              {!playing && (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={`Play video: ${active.title}`}
                  className="video-play-button"
                >
                  <span className="video-play-icon" aria-hidden="true">
                    <span className="video-play-ring" />
                    <Icon name="play" className="h-7 w-7" />
                  </span>
                  <span className="video-play-text">Play</span>
                </button>
              )}

              <span className="video-duration-badge" aria-hidden="true">{active.duration}</span>
            </div>
          </div>

          <div className="video-side">
            <h3 id="video-heading" className="font-display text-xl font-extrabold text-ink">
              {active.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-soft">{active.description}</p>

            <ol className="video-steps">
              {steps.map((step) => (
                <li key={step.number}>
                  <span className="video-step-number" aria-hidden="true">{step.number}</span>
                  <div>
                    <h4>{step.title}</h4>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href="#plans" className="btn-primary text-base">
                Compare plans <span aria-hidden="true">→</span>
              </a>
              <a href="#setup" className="video-secondary-cta">
                Read the setup steps
              </a>
            </div>
          </div>
        </div>

        <div className="video-thumbs" role="group" aria-label="Choose a video">
          {videos.map((video) => {
            const isActive = video.id === activeId;
            return (
              <button
                key={video.id}
                type="button"
                onClick={() => selectVideo(video.id)}
                aria-pressed={isActive}
                className={`video-thumb ${isActive ? "video-thumb-active" : ""}`}
              >
                <span className="video-thumb-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={video.poster} alt="" className="h-full w-full object-cover" />
                  <span className="video-thumb-play" aria-hidden="true">
                    <Icon name="play" className="h-4 w-4" />
                  </span>
                  <span className="video-thumb-duration" aria-hidden="true">{video.duration}</span>
                </span>
                <span className="video-thumb-title">{video.title}</span>
                <span className="video-thumb-desc">{video.description}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-6 text-center text-sm text-slate-soft">
          Videos are short, captioned and work on phone, tablet and TV browsers. Prefer a person?{" "}
          <a href="#setup" className="font-bold text-brand underline underline-offset-4">
            Ask support on WhatsApp
          </a>{" "}
          what fits your device.
        </p>
      </div>
    </section>
  );
}
