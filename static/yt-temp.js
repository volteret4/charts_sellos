// Playlists temporales de YouTube con los discos que se ven en el grid: una para
// álbumes, otra para EP y otra para singles. Usan youtube.com/watch_videos, que no
// necesita cuenta ni API pero solo admite 50 vídeos: con más, salen en tramos.
// Entran todos los vídeos de cada disco (los enlaces propios si los hay; si no, todos los
// encontrados), sin repetir el mismo tema subido por varios canales dentro de un disco. Si
// uno es un «full album/EP», el disco va solo con ese.
// Cuando la playlist de verdad de esa fuente y tipo está completa en YouTube (la sube
// scripts/charts_yt_playlists.py de tumtumpa y la anuncia /api/ytlists), el botón enlaza a
// ella, siempre que el grid muestre la fuente entera, sin buscar ni filtrar.
// Mismo fichero en charts_sellos, charts_creditos, charts_orpheus y charts_artistas.
(function () {
  const TYPES = [['Album', 'Álbumes'], ['EP', 'EPs'], ['Single', 'Singles']];
  const MAX = 50;
  let REAL = {}, last = null;
  fetch('/api/ytlists').then(r => r.json())
    .then(d => { REAL = d || {}; if (last) window.ytTempRender(last); }).catch(() => {});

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

  // «Full Album», «[FULL EP]», «full-album»…
  function isFull(title) {
    return /\bfull (?:album|ep)\b/.test(fold(title).replace(/[^\p{L}\p{N}]+/gu, ' '));
  }

  // Igual que disc_videos de discos_completos.py: los enlaces propios si los hay; si no, lo
  // encontrado (y lo de la búsqueda completa), solo el «full album/EP» si hay uno y sin el
  // mismo tema repetido
  function videoIds(a) {
    const parse = u => { const v = u && typeof ytParse === 'function' ? ytParse(u) : null; return v && v.id ? v.id : null; };
    const own = (a.custom || []).map(parse).filter(Boolean);
    if (own.length) return [...new Set(own)];
    const vids = [...(a.videos || []), ...(a.youtube ? [{id: parse(a.youtube), title: ''}] : []),
                  ...(a.full_videos || [])].filter(v => v && v.id);
    const full = vids.find(v => isFull(v.title));
    if (full) return [full.id];
    const seen = new Set(), out = [];
    for (const v of vids) {
      const k = v.title ? songKey(v.title, a.artist) : v.id;
      if ((k && seen.has(k)) || out.includes(v.id)) continue;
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

  function group(name, list, real) {
    const span = document.createElement('span');
    span.className = 'yt-temp-group';
    if (real) {
      const a = link([], `▶ ${name} ${list.length}`, 'Playlist de YouTube con todos los vídeos de sus discos');
      a.href = 'https://www.youtube.com/playlist?list=' + encodeURIComponent(real);
      a.classList.add('yt-real');
      span.appendChild(a);
      return span;
    }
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
    last = data;
    el.innerHTML = '';
    const typed = data.some(a => a.rtype);
    const groups = typed
      ? TYPES.map(([t, name]) => [name, ids(data.filter(a => a.rtype === t)), t])
      : [['Playlist', ids(data), 'Todo']];
    // SRC y ALL son de app.js: la fuente abierta (clave, u objeto en orpheus) y todos sus discos
    const key = typeof SRC === 'string' ? SRC : (SRC && SRC.key);
    const whole = typeof ALL !== 'undefined' && data.length === ALL.length;
    const real = (whole && key && REAL[key]) || {};
    for (const [name, list, t] of groups)
      if (list.length) el.appendChild(group(name, list, real[t]));
    el.hidden = !el.children.length;
  };
})();
