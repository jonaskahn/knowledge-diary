<script lang="ts">
  /**
   * Select text anywhere in the page content → a small bar appears above it
   * with "Note" and "Ask". The note keeps the selected text as a quote and
   * remembers which section it came from.
   */
  import { route } from '$lib/nav';
  import { openDrawer, pageScope } from '$lib/stores/ui';
  import Icon from './Icon.svelte';

  let pos = $state<{ x: number; y: number } | null>(null);
  let quote = '';
  let anchor: string | undefined;
  let label = '';

  const STEP: Record<string, string> = {
    's-learn': 'Learn',
    's-example': 'Example',
    's-check': 'Check',
    's-interview': 'Interview',
    's-exercise': 'Exercise',
  };

  function update() {
    const sel = getSelection();
    const scope = pageScope($route);
    if (!scope || !sel || sel.isCollapsed || sel.rangeCount === 0) return (pos = null);
    const text = sel.toString().replace(/\s+/g, ' ').trim();
    if (text.length < 3) return (pos = null);
    const range = sel.getRangeAt(0);
    const host =
      range.commonAncestorContainer instanceof Element
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;
    const main = document.getElementById('main');
    if (!host || !main?.contains(host) || host.closest('textarea, input, button, .panel-notes, .no-select-note'))
      return (pos = null);
    const section = host.closest<HTMLElement>('[id^="s-"], [id^="cp-"]');
    anchor = section?.id;
    label = anchor ? (STEP[anchor] ?? '') : '';
    quote = text.length > 400 ? text.slice(0, 400) + '…' : text;
    const rect = range.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return (pos = null);
    pos = { x: Math.min(Math.max(rect.left + rect.width / 2, 90), innerWidth - 90), y: Math.max(rect.top, 110) };
  }

  let timer: ReturnType<typeof setTimeout>;
  function onselect() {
    clearTimeout(timer);
    timer = setTimeout(update, 180);
  }

  function take(kind: 'note' | 'question') {
    const scope = pageScope($route);
    if (!scope) return;
    const step = anchor && STEP[anchor] ? anchor.replace('s-', '') : undefined;
    openDrawer({
      ref: step ? `${scope.ref}#${step}` : scope.ref,
      where: label ? `${scope.where} · ${label}` : scope.where,
      kind,
      quote: quote.replace(/…$/, ''),
      anchor,
    });
    getSelection()?.removeAllRanges();
    pos = null;
  }
</script>

<svelte:document onselectionchange={onselect} />
<svelte:window onscroll={() => pos && update()} />

{#if pos}
  <div class="bar no-print" style="left:{pos.x}px; top:{pos.y}px" role="toolbar" aria-label="Note on selection">
    <button type="button" onmousedown={(e) => e.preventDefault()} onclick={() => take('note')}>
      <Icon name="note" size={16} />Note
    </button>
    <button type="button" onmousedown={(e) => e.preventDefault()} onclick={() => take('question')}>
      <Icon name="help" size={16} />Ask
    </button>
  </div>
{/if}

<style>
  .bar {
    position: fixed;
    z-index: 45;
    transform: translate(-50%, calc(-100% - 10px));
    display: flex;
    gap: 2px;
    padding: 4px;
    background: var(--ink);
    color: var(--bg);
    border-radius: 999px;
    box-shadow: var(--shadow);
    animation: pop 0.15s ease;
  }
  .bar::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -5px;
    width: 10px;
    height: 10px;
    background: var(--ink);
    transform: translateX(-50%) rotate(45deg);
    border-radius: 2px;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    position: relative;
    z-index: 1;
  }
  button:hover {
    background: color-mix(in srgb, var(--bg) 18%, transparent);
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translate(-50%, calc(-100% - 4px));
    }
  }
</style>
