<script lang="ts">
  import SearchBox from '$lib/ui/SearchBox.svelte';

  interface Props {
    query: string;
  }

  let { query }: Props = $props();
</script>

<h1>Search the whole book</h1>
<p class="lead">
  Questions, answer text, comparison tables, glossary terms, drills, numbers and quiz cards — one index over everything.
</p>
<SearchBox initial={query} big />

<p style="margin-top:28px">
  <a class="btn" href="#/">Back to the map</a>
</p>
