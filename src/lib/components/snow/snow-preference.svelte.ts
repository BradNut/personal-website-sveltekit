import { isSnowChoice, SNOW_CHOICES, SNOW_STORAGE_KEY, type SnowChoice } from '#lib/constants/snow.ts';

/**
 * The reader's Snow Choice, shared by the toggle and the snow itself. It starts on (the server can't read
 * `localStorage`) and only changes in the browser: `restore()` from onMount, then `choose()`.
 */
class SnowPreference {
  choice = $state<SnowChoice>(SNOW_CHOICES.on);

  readonly enabled = $derived(this.choice === SNOW_CHOICES.on);

  restore() {
    try {
      const remembered = localStorage.getItem(SNOW_STORAGE_KEY);
      if (isSnowChoice(remembered)) this.choice = remembered;
    } catch {
      // Storage blocked: keep the default
    }
  }

  choose(choice: SnowChoice) {
    this.choice = choice;
    try {
      localStorage.setItem(SNOW_STORAGE_KEY, choice);
    } catch {
      // Storage blocked: the choice lasts until the page reloads
    }
  }
}

export const snowPreference = new SnowPreference();
