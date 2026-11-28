import { mount } from 'svelte';
import '@fontsource-variable/outfit';
import '$lib/styles/tokens.css';
import '$lib/styles/print.css';
import App from './App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('#app not found');

export default mount(App, { target });
