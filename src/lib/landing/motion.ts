// Single source of truth for landing-page motion. Retime the page from here.
export const ease = {
  out: [0.22, 1, 0.36, 1] as [number, number, number, number],
  inOut: [0.65, 0, 0.35, 1] as [number, number, number, number],
};

export const duration = { fast: 0.2, base: 0.5, slow: 0.9 };

export const heroIntro = { lineStagger: 0.09, lineDuration: 0.9, delay: 0.1 };

// Hero sale demo, in milliseconds from the start of each loop.
export const demo = {
  scan: [900, 1900, 2900], // when each item is scanned
  cash: 4200, // cash received appears
  change: 5200, // change appears
  paid: 6200, // "Paid" stamp
  hold: 4500, // how long the finished receipt rests before looping
  count: 0.6, // seconds for the total to tween
};

// "A day at the counter" scroll story.
export const story = {
  scrollPerStep: 85, // % of viewport height of scroll spent on each step
};

// Shared reveal for items inside a visual. Pass the delay via `custom`.
export const reveal = {
  off: { opacity: 0, y: 14 },
  on: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: duration.base, ease: ease.out, delay },
  }),
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
