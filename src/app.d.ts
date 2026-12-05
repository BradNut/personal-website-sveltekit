// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
declare global {
  interface Window {
    /** The Umami tracker, when its script has loaded and the reader isn't blocking it. */
    umami?: { track: (event: string, data?: Record<string, string>) => void };
  }

  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface Platform {}
    interface Document {
      startViewTransition: (callback: never) => void; // Add your custom property/method here
    }
  }
}

export {};
