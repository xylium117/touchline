import type { Variants, Transition } from 'framer-motion';

export const TRANSITION_FAST: Transition = {
  duration: 0.16,
  ease: [0.16, 1, 0.3, 1],
};

export const TRANSITION_STANDARD: Transition = {
  duration: 0.24,
  ease: [0.16, 1, 0.3, 1],
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: TRANSITION_STANDARD },
  exit: { opacity: 0, y: -4, transition: TRANSITION_FAST },
};

export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: TRANSITION_FAST },
  exit: { opacity: 0, transition: TRANSITION_FAST },
};

export const modalPanelVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TRANSITION_STANDARD },
  exit: { opacity: 0, scale: 0.98, y: 4, transition: TRANSITION_FAST },
};

export const sidePanelVariants: Variants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: TRANSITION_STANDARD },
  exit: { opacity: 0, x: 24, transition: TRANSITION_FAST },
};

export const popoverVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TRANSITION_FAST },
  exit: { opacity: 0, scale: 0.96, y: -4, transition: TRANSITION_FAST },
};

export const listContainerVariants: Variants = {
  animate: {
    transition: {
      staggerChildren: 0.03,
    },
  },
};

export const listItemVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: TRANSITION_FAST },
};
