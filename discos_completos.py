"""Todas las canciones de un disco, para la última pasada de las playlists de YouTube
(scripts/charts_yt_playlists.py de tumtumpa).

Primero los vídeos que Discogs enlaza en la edición. Si entre ellos, o entre los que el
disco ya tenía, hay un «full album» o «full EP», con ese basta. Si no, yt-dlp busca, una
a una y despacio, las canciones del listado que siguen sin vídeo.

Mismo fichero en charts_sellos, charts_creditos, charts_artistas y charts_orpheus: cada
uno le pasa su forma de pedir a Discogs y de lanzar yt-dlp.
"""
import json
import re
import time
import unicodedata

YT_ID = re.compile(r'(?:[?&]v=|youtu\.be/|/(?:embed|shorts|live|v)/)([\w-]{11})(?![\w-])')
_BAD = {'reaction', 'review', 'unboxing', 'interview', 'trailer', 'tutorial', 'karaoke', 'lesson', 'teaser',
        'cover', 'live'}


class Blocked(Exception):
    """YouTube pide confirmar que no somos un bot."""


def fold(t):
    t = unicodedata.normalize('NFKD', t or '')
    return ''.join(c for c in t if not unicodedata.combining(c)).lower()


def words(t):
    return re.sub(r'[\W_]+', ' ', fold(t)).split()


def is_full(title):
    """«Full Album», «[FULL EP]», «full-album»…"""
    return bool(re.search(r'\bfull (?:album|ep)\b', ' '.join(words(title))))


def song_key(title, artist):
    """Título del tema sin artista, número de catálogo ni signos: «Alexander Kowalski -
    Cycles The Opening (MordLP003)» y «Cycles (The Opening)» son el mismo."""
    t, a = fold(title), fold(artist).strip()
    if a and t.startswith(a):
        t = t[len(a):]
    t = re.sub(r'[\[(][^\])]*\d[^\])]*[\])]', '', t)
    return re.sub(r'[\W_]+', '', t)


def disc_videos(base, extra, artist):
    """Los vídeos con que entra un disco en las playlists, en orden: los que ya tenía
    (`base`, el mejor primero) y los de la búsqueda completa (`extra`). Si alguno es un
    «full album/EP», solo ese; si no, sin el mismo tema subido por varios canales."""
    vids = [v for v in [*base, *extra] if v.get('id')]
    full = next((v for v in vids if is_full(v.get('title'))), None)
    if full:
        return [full['id']]
    seen, out = set(), []
    for v in vids:
        k = song_key(v['title'], artist) if v.get('title') else v['id']
        if (k and k in seen) or v['id'] in out:
            continue
        if k:
            seen.add(k)
        out.append(v['id'])
    return out


def _covers(title, track):
    """¿El título de un vídeo nombra esta canción?"""
    tw = set(words(title))
    need = [w for w in words(track) if w not in {'the', 'a', 'feat', 'ft', 'original', 'mix'}]
    return bool(need) and all(w in tw for w in need)


def discogs_videos(dget, artist, album, ref=None):
    """Vídeos de YouTube que Discogs enlaza en la edición. `ref`: «release/123» o
    «master/45» si ya se sabe; si no, se busca. dget(path, params) → JSON de la API."""
    if not ref:
        for kind in ('master', 'release'):
            res = dget('/database/search', {'artist': artist, 'release_title': album, 'type': kind,
                                            'per_page': 3}).get('results') or []
            if res:
                ref = f"{kind}/{res[0]['id']}"
                break
    if not ref:
        return []
    kind, rid = ref.split('/', 1)
    detail = dget(f'/{kind}s/{rid}')
    sources = [detail]
    # En los master los vídeos suelen estar en la edición principal
    if kind == 'master' and detail.get('main_release'):
        sources.append(dget(f"/releases/{detail['main_release']}"))
    out, seen = [], set()
    for src in sources:
        for v in src.get('videos') or []:
            m = YT_ID.search(v.get('uri') or v.get('url') or '')
            if m and m.group(1) not in seen:
                seen.add(m.group(1))
                out.append({'id': m.group(1), 'title': v.get('title') or '', 'source': 'discogs'})
    return out


def search_track(run, artist, track, various=False, cookies=None):
    """El vídeo de una canción con yt-dlp, o None. run(cmd) → CompletedProcess."""
    cmd = ['yt-dlp', f'ytsearch5:{track if various else f"{artist} {track}"}', '--dump-single-json',
           '--flat-playlist', '--quiet', '--no-warnings', '--socket-timeout', '20']
    if cookies:
        cmd += ['--cookies', cookies]
    proc = run(cmd)
    if proc.returncode:
        err = (proc.stderr or '').strip()
        if 'confirm you' in err or 'Sign in' in err:
            raise Blocked(err.splitlines()[-1])
        raise RuntimeError(err.splitlines()[-1] if err else f'yt-dlp salió con {proc.returncode}')
    aw = set(words(artist))
    for e in json.loads(proc.stdout).get('entries') or []:
        if not e or not e.get('id'):
            continue
        title, channel = e.get('title') or '', e.get('channel') or e.get('uploader') or ''
        duration = e.get('duration') or 0
        if duration and not 30 <= duration <= 1200:
            continue
        if not _covers(title, track):
            continue
        if (set(words(title)) & _BAD) - set(words(track)):
            continue
        hay = set(words(f'{title} {channel}'))
        if not various and aw and len(aw & hay) / len(aw) < 0.5:
            continue
        return {'id': e['id'], 'title': title, 'source': 'yt-dlp'}
    return None


def complete(known, discogs, tracklist, artist, search, wait):
    """Vídeos nuevos de un disco. `known`: los que ya tenía; `discogs`: los de Discogs;
    `search(track)`: busca una canción (None si no hay). Entre búsqueda y búsqueda se
    duerme `wait` segundos."""
    if any(is_full(v.get('title')) for v in known):
        return []
    full = next((v for v in discogs if is_full(v.get('title'))), None)
    if full:
        return [full]
    have = list(known)
    new = []
    for v in discogs:
        if v['id'] not in {x['id'] for x in have}:
            have.append(v)
            new.append(v)
    for track in tracklist:
        if not track or any(_covers(v.get('title') or '', track) for v in have):
            continue
        v = search(track)
        time.sleep(wait)
        if v and v['id'] not in {x['id'] for x in have}:
            if is_full(v['title']):
                return [v]
            have.append(v)
            new.append(v)
    return new
