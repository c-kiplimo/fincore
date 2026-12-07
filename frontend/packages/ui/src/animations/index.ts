/**
 * Animation System
 * Reusable animation utilities for consistent motion design
 */

// Transition presets
export const transitions = {
  fast: 'all 150ms ease-out',
  normal: 'all 250ms ease-out',
  slow: 'all 400ms ease-out',
  colors: 'color 150ms ease-out, background-color 150ms ease-out, border-color 150ms ease-out',
  transform: 'transform 250ms ease-out',
  opacity: 'opacity 200ms ease-out',
  shadow: 'box-shadow 200ms ease-out',
};

// Animation class names (to be used with Tailwind animate utilities or custom CSS)
export const animationClasses = {
  fadeIn: 'animate-fadeIn',
  fadeOut: 'animate-fadeOut',
  slideInRight: 'animate-slideInRight',
  slideInLeft: 'animate-slideInLeft',
  slideInTop: 'animate-slideInTop',
  slideInBottom: 'animate-slideInBottom',
  scaleIn: 'animate-scaleIn',
  scaleOut: 'animate-scaleOut',
  pulse: 'animate-pulse',
  spin: 'animate-spin',
  bounce: 'animate-bounce',
};

// Duration values
export const durations = {
  fast: '150ms',
  normal: '250ms',
  slow: '400ms',
};

// Easing functions
export const easings = {
  linear: 'linear',
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
  easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
};
