import { EFFECT_CHOICE_STORAGE_KEY, type EffectChoice, rememberedEffectChoice, SEASONAL_CHOICE } from '#lib/constants/seasonal-effects.ts';

/**
 * The reader's Effect Choice, shared by the effects menu and the particles. It starts on Seasonal (the server can't
 * read `localStorage`) and only changes in the browser: `restore()` from onMount, then `choose()`.
 */
class EffectChoiceState {
  current = $state<EffectChoice>(SEASONAL_CHOICE);

  restore() {
    try {
      this.current = rememberedEffectChoice(localStorage);
    } catch {
      // Storage blocked: keep the default
    }
  }

  choose(choice: EffectChoice) {
    this.current = choice;
    try {
      localStorage.setItem(EFFECT_CHOICE_STORAGE_KEY, choice);
    } catch {
      // Storage blocked: the choice lasts until the page reloads
    }
  }
}

export const effectChoice = new EffectChoiceState();
