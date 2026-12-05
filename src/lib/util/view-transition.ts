import type { OnNavigate } from '$app/navigation';

interface ViewTransitionContext {
  /** Whether the browser has `document.startViewTransition`. */
  supported: boolean;
  /** Whether the reader asked for reduced motion. */
  reducedMotion: boolean;
}

/**
 * Whether a navigation should cross-fade with a View Transition. Shallow `goto` calls (state-only
 * updates such as pagination) don't, and neither does anything when the browser lacks the API or the
 * reader prefers reduced motion.
 */
export function shouldAnimateNavigation(
  navigation: Pick<OnNavigate, 'shallow' | 'type'>,
  { supported, reducedMotion }: ViewTransitionContext,
): boolean {
  if (navigation.shallow && navigation.type === 'goto') return false;
  return supported && !reducedMotion;
}
