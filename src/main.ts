import { mount } from 'svelte';
import '@fontsource-variable/outfit';
import '$lib/styles/tokens.css';
import '$lib/styles/print.css';
import App from './App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('#app not found');

export default mount(App, { target });

// Offline study. Registered after load so it never delays the first paint, and
// only in production: a dev server with a cache in front of it is a debugging trap.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* offline support is a bonus, not a requirement */
    });
  });
}
