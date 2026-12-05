// Botones del detalle de un disco para conseguirlo:
// - «◈ Orpheus»: charts_orpheus (puerto 8745, el que tiene la clave de la API) mira si el
//   disco existe; si está, enlaza a su grupo de torrents, y si no, a la búsqueda, atenuado.
// - «⇩ Soulseek»: enlace nicobuscar://, que en el PC abre el manejador de
//   ~/Scripts/Musica/MoverMusica/nicobuscar.py: deja la búsqueda al plugin «Búsqueda
//   externa» de Nicotine+ y lo abre.
// Mismo fichero en charts_sellos, charts_creditos, charts_artistas y charts_orpheus
// (en este, sin el de Orpheus: sus discos ya enlazan a Orpheus).
(function () {
  const ORPHEUS = `${location.protocol}//${location.hostname}:8745`;
  const VARIOUS = /^(various( artists)?|va|v\/a)$/i;

  function escAttr(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  }

  function orpheusSearch(a) {
    const q = new URLSearchParams({action: 'advanced', groupname: a.album || '', order_by: 'seeders'});
    if (!VARIOUS.test((a.artist || '').trim())) q.set('artistname', a.artist || '');
    return 'https://orpheus.network/torrents.php?' + q;
  }

  function soulseekLink(a) {
    const q = new URLSearchParams({album: a.album || ''});
    if (!VARIOUS.test((a.artist || '').trim())) q.set('artist', a.artist || '');
    return 'nicobuscar://buscar?' + q;
  }

  window.searchButtons = function (a, withOrpheus = true) {
    return (withOrpheus
      ? `<a class="d-btn d-btn-orpheus pending" id="d-orpheus" href="${escAttr(orpheusSearch(a))}" target="_blank" rel="noopener" title="Mirando si está en Orpheus…">◈ Orpheus…</a>`
      : '')
      + `<a class="d-btn d-btn-slsk" href="${escAttr(soulseekLink(a))}" title="Buscar en Soulseek (Nicotine+ de este PC)">⇩ Soulseek</a>`;
  };

  window.checkOrpheus = async function (a) {
    const btn = document.getElementById('d-orpheus');
    if (!btn) return;
    const mine = btn.dataset.key = `${a.artist}|${a.album}`;
    let r = null;
    try {
      const res = await fetch(`${ORPHEUS}/api/lookup?` + new URLSearchParams({artist: a.artist || '', album: a.album || ''}));
      r = await res.json();
    } catch (e) { r = {error: 'charts_orpheus no responde'}; }
    const now = document.getElementById('d-orpheus');
    if (!now || now.dataset.key !== mine) return;   // ya se ha pasado a otro disco
    now.classList.remove('pending');
    if (r.url) now.href = r.url;
    if (r.error) {
      now.textContent = '◈ Buscar en Orpheus';
      now.title = r.error;
    } else if (r.found) {
      now.textContent = '◈ En Orpheus';
      now.title = 'Está en Orpheus: abre su grupo de torrents';
    } else {
      now.textContent = '◈ No está en Orpheus';
      now.title = 'No aparece en Orpheus: abre la búsqueda';
      now.classList.add('missing');
    }
  };
})();
