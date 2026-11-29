<script lang="ts">
  /** Old `#/q/<id>` links (bookmarks, search) open the lesson that teaches it. */
  import { lessonForQuestion } from '$lib/learn';
  import { goto } from '$lib/nav';

  interface Props {
    id: string;
  }
  let { id }: Props = $props();
  let missing = $state(false);

  $effect(() => {
    lessonForQuestion(id).then((href) => (href ? goto(href, true) : (missing = true)));
  });
</script>

<div class="page">
  {#if missing}<h1>Question not found</h1>
    <a class="btn" href="#/">Back to the path</a>{:else}<p class="muted">Opening…</p>{/if}
</div>
