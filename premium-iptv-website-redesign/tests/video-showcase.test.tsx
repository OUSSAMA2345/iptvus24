import fs from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import VideoShowcase from "../src/components/VideoShowcase";
import HeroVideo from "../src/components/HeroVideo";

const publicDir = path.resolve(__dirname, "../public");
const videoFiles = [
  "videos/hero-showcase.mp4",
  "videos/hero-showcase.webm",
  "videos/hero-showcase.vtt",
  "videos/how-it-works.mp4",
  "videos/how-it-works.webm",
  "videos/how-it-works.vtt",
];

describe("Video showcase", () => {
  afterEach(() => cleanup());

  it("ships every video, fallback format and caption file", () => {
    for (const file of videoFiles) {
      const full = path.join(publicDir, file);
      expect(fs.existsSync(full), `${file} should exist`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it("renders a captioned player with a labelled play button and video picker", () => {
    const { container } = render(<VideoShowcase />);

    expect(container.querySelector("section#video")).toBeTruthy();
    const video = container.querySelector("section#video video");
    expect(video?.getAttribute("poster")).toBe("/images/hero-cinema-living.jpg");
    expect(video?.querySelector('track[kind="captions"]')?.getAttribute("src")).toBe("/videos/hero-showcase.vtt");
    expect(screen.getByRole("button", { name: "Play video: Cinematic tour" })).toBeTruthy();

    const picker = screen.getByRole("group", { name: "Choose a video" });
    const options = picker.querySelectorAll("button");
    expect(options).toHaveLength(2);
    expect(options[0]?.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(options[1]!);
    expect(options[1]?.getAttribute("aria-pressed")).toBe("true");
    const swapped = container.querySelector("section#video video");
    expect(swapped?.querySelector('source[type="video/mp4"]')?.getAttribute("src")).toBe("/videos/how-it-works.mp4");
    expect(screen.getByRole("button", { name: "Play video: How it works — 3 steps" })).toBeTruthy();
  });

  it("keeps the ambient hero video decorative and muted", () => {
    const { container } = render(<HeroVideo />);
    const video = container.querySelector("video")!;
    expect(video.getAttribute("aria-hidden")).toBe("true");
    expect(video.muted).toBe(true);
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.getAttribute("poster")).toBe("/images/hero-cinema-living.jpg");
  });
});
