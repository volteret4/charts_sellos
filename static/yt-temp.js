// Playlists temporales de YouTube con los discos que se ven en el grid: una para
// álbumes, otra para EP y otra para singles. Usan youtube.com/watch_videos, que no
// necesita cuenta ni API pero solo admite 50 vídeos: con más, salen en tramos.
// Entran todos los vídeos de cada disco (los enlaces propios si los hay; si no, todos los
// encontrados), sin repetir el mismo tema subido por varios canales dentro de un disco.
// Mismo fichero en charts_sellos, charts_creditos, charts_orpheus y charts_artistas.
(function () {
  const TYPES = [['Album', 'Álbumes'], ['EP', 'EPs'], ['Single', 'Singles']];
  const MAX = 50;

  function fold(t) {
    return (t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  }

  // Título del tema sin artista, número de catálogo ni signos: «Alexander Kowalski - Cycles
  // The Opening (MordLP003)» y «Cycles (The Opening)» son el mismo
  function songKey(title, artist) {
    let t = fold(title);
    const a = fold(artist).trim();
    if (a && t.startsWith(a)) t = t.slice(a.length);
    return t.replace(/[\[(][^\])]*\d[^\])]*[\])]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
  }

  function videoIds(a) {
    const own = [...(a.custom || []), ...(a.custom && a.custom.length ? [] : [a.youtube])]
      .map(u => u && typeof ytParse === 'function' ? ytParse(u) : null)
      .filter(v => v && v.id).map(v => v.id);
    if (own.length) return own;
    const seen = new Set(), out = [];
    for (const v of a.videos || []) {
      const k = v.title ? songKey(v.title, a.artist) : v.id;
      if (!v.id || (k && seen.has(k))) continue;
      if (k) seen.add(k);
      out.push(v.id);
    }
    return out;
  }

  function ids(items) {
    return [...new Set(items.flatMap(videoIds))];
  }

  function link(list, text, title) {
    const a = document.createElement('a');
    a.href = 'https://www.youtube.com/watch_videos?video_ids=' + list.join(',');
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = text;
    a.title = title;
    return a;
  }

  function group(name, list) {
    const span = document.createElement('span');
    span.className = 'yt-temp-group';
    if (list.length <= MAX) {
      span.appendChild(link(list, `▶ ${name} ${list.length}`, `Playlist temporal de YouTube con ${list.length} vídeos`));
      return span;
    }
    span.append(`▶ ${name} ${list.length}:`);
    for (let i = 0; i < list.length; i += MAX) {
      const part = list.slice(i, i + MAX);
      span.append(' ', link(part, String(i / MAX + 1), `Vídeos ${i + 1}–${i + part.length}`));
    }
    return span;
  }

  window.ytTempRender = function (data) {
    const el = document.getElementById('yt-temp');
    if (!el) return;
    el.innerHTML = '';
    const typed = data.some(a => a.rtype);
    const groups = typed
      ? TYPES.map(([t, name]) => [name, ids(data.filter(a => a.rtype === t))])
      : [['Playlist', ids(data)]];
    for (const [name, list] of groups)
      if (list.length) el.appendChild(group(name, list));
    el.hidden = !el.children.length;
  };
})();
