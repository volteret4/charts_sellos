// Playlists temporales de YouTube con los discos que se ven en el grid: una para
// álbumes, otra para EP y otra para singles. Usan youtube.com/watch_videos, que no
// necesita cuenta ni API pero solo admite 50 vídeos: con más, salen en tramos.
// Un vídeo por disco (el enlace propio si lo hay; si no, el mejor encontrado) y sin repetir.
// Mismo fichero en charts_sellos, charts_creditos, charts_orpheus y charts_artistas.
(function () {
  const TYPES = [['Album', 'Álbumes'], ['EP', 'EPs'], ['Single', 'Singles']];
  const MAX = 50;

  function videoId(a) {
    const urls = [...(a.custom || []), a.youtube].filter(Boolean);
    for (const u of urls) {
      const v = typeof ytParse === 'function' ? ytParse(u) : null;
      if (v && v.id) return v.id;
    }
    const v = (a.videos || [])[0];
    return v && v.id ? v.id : null;
  }

  function ids(items) {
    return [...new Set(items.map(videoId).filter(Boolean))];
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
