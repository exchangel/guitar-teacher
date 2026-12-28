<script lang="ts">
  const pages = [
    ['warmup', 'Warm-up', 'Four short exercises on the click'],
    ['improvise', 'Improvise', 'A drone, a scale and a record button'],
    ['theory', 'Theory', 'Fretboard, circle of fifths, chords'],
    ['progress', 'Progress', 'Tempo, timing and weekly recordings'],
    ['audio', 'Audio setup', 'Input, latency, tap key'],
    ['settings', 'Settings', 'Practice, look, backup'],
  ];
</script>

<h1>More</h1>
<ul class="list">
  {#each pages as [id, title, text] (id)}
    <li class="row">
      <a href="#/{id}">
        <h3>{title}</h3>
        <span class="where">{text}</span>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    margin-top: 16px;
  }
</style>
