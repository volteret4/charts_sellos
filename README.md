# Charts de sellos

Escribes el nombre de un sello y muestra todo lo que ha publicado, con vídeos de YouTube y la información de Last.fm.

**[Instalación](#instalación-individual)** · **[Uso](#uso)** · [Documentación](https://volteret4.github.io/docs/proyectos/charts_sellos/)

## Para qué sirve

Para explorar el catálogo de un sello de un vistazo: un mosaico de portadas con vídeos de YouTube e información de Last.fm, guardado en tu servidor para no repetir consultas.

## Instalación individual

Necesitas Docker.

```bash
git clone https://github.com/volteret4/charts_sellos.git
```

```bash
cd charts_sellos && cp .env.example .env && mkdir -p data
```

```bash
docker build -t charts-sellos .
```

```bash
docker run -d --name charts-sellos --restart unless-stopped --env-file .env -e CHARTS_DATA_DIR=/app/data -v "$PWD/data:/app/data" -p 8792:8792 charts-sellos
```

Se abre en <http://localhost:8792>.

## Instalación desde tumtumpa

Este módulo forma parte de [tumtumpa](https://volteret4.github.io/tumtumpa-web/), que permite elegir qué módulos instalar: [ver la instalación](https://github.com/volteret4/tumtumpa-web#instalación). Allí se llama `charts_sellos`.

## Uso

Escribe el nombre de un sello, elige la coincidencia correcta y qué secciones traer. El catálogo se va completando en segundo plano. Pulsa un disco para ver sus vídeos y su información; **▶ Álbumes**, **▶ EPs** y **▶ Singles** abren una playlist de YouTube con lo que estás viendo.

## Versión pública

Hay una [versión para navegador](https://volteret4.github.io/charts-web/sellos/) que no necesita servidor: guarda las búsquedas en tu navegador y usa tus propias claves.

## Cambiar a otro servicio

Con `CHARTS_SWITCH=Nombre:puerto,Nombre:puerto` en el `.env`, la barra lateral muestra un selector con los servicios de ese mismo host que estén respondiendo. Sin la variable no aparece.

## Cómo funciona

1. **Búsqueda**: se piden candidatos a MusicBrainz y Discogs. Se marca por defecto la coincidencia exacta de cada fuente, y puedes cambiarla porque hay muchos sellos homónimos.
2. **Catálogo**: se juntan los dos catálogos por artista + título. MusicBrainz manda en el tipo de disco. Lo que solo está en Discogs saca el tipo de su campo de formato, y un `12"` o `7"` sin más descripción se clasifica como EP o single por aproximación.
3. **Last.fm**: oyentes, escuchas, etiquetas, portada, wiki y canciones del disco; oyentes, escuchas, etiquetas, biografía y similares del artista. Con `LASTFM_USERNAME` también tus escuchas de cada disco. Se refresca a los 14 días.
4. **YouTube**: `yt-dlp` busca y guarda hasta 5 vídeos cuyo título o canal nombren disco y artista (o el sello, en recopilatorios de varios artistas). Si un disco solo está subido pista a pista, valen los vídeos del artista que nombren una de sus canciones o su número de catálogo. Si aún no se ha buscado un disco, se busca al pulsarlo.

Al añadir un sello eliges qué secciones traer (álbumes, EP, singles, recopilatorios…). El botón **Secciones** las cambia después: lo desmarcado desaparece y, al volver a marcarlo, no se repiten las consultas ya guardadas.

El grid aparece al terminar el catálogo y se va rellenando. Un trabajo interrumpido continúa al reiniciar, sin repetir lo guardado.

Hay dos colas independientes. La primera trae catálogo y Last.fm; al terminar, el sello pasa a la de YouTube. Así, mientras se buscan los vídeos de un sello, los siguientes ya van trayendo su información. YouTube va después porque aprovecha las canciones y la duración que da Last.fm.

## Buscar en Orpheus y Soulseek

En el detalle de cada disco, **◈ Orpheus** enlaza a su grupo de torrents si existe (lo mira `charts_orpheus`, puerto 8745, con su clave de la API) o a la búsqueda si no, y **⇩ Soulseek** lo busca en el Nicotine+ del PC: el enlace `nicobuscar://` lo abre `~/Scripts/Musica/MoverMusica/nicobuscar.py`, que se lo pasa al plugin «Búsqueda externa». Sin `charts_orpheus` arrancado, el botón de Orpheus abre la búsqueda.

## Playlists de YouTube

Sobre el grid, **▶ Álbumes**, **▶ EPs** y **▶ Singles** abren en YouTube una playlist temporal (sin cuenta) con lo que se está viendo: todos los vídeos de cada disco (los enlaces propios si los hay), sin repetir el mismo tema subido por varios canales. YouTube solo admite 50 vídeos en estas playlists, así que con más salen en tramos (1, 2, 3…).

`/api/playlists` da lo mismo por cada fuente para `scripts/charts_yt_playlists.py` de tumtumpa, que cada noche las crea como playlists de verdad en un canal de YouTube.

**Búsqueda completa** (`discos_completos.py`, apagada hasta que el script la enciende con `POST /api/full/start` cuando todas las playlists están al día): por cada disco, los vídeos que Discogs enlaza en la edición y, si no hay un «full album/EP», yt-dlp busca una a una y despacio (`FULL_YT_WAIT`, 20 s por defecto) las canciones del listado de Last.fm que siguen sin vídeo. Lo guarda en las columnas `full_videos`/`full_at` de la tabla `albums` y lo añade a `/api/playlists` y a las playlists temporales. `GET /api/full` dice cómo va. Si un disco tiene un vídeo «full album» o «full EP», va solo con ese.

## Desarrollo

Sin Docker y desde esta carpeta (lee `.env` si existe):

```bash
pip install -r requirements.txt && python app.py
```

| Variable | Para qué |
|---|---|
| `LASTFM_API_KEY` | Información de Last.fm |
| `DISCOGS_TOKEN` | Opcional: sin él solo se usa MusicBrainz |
| `LASTFM_USERNAME` | Opcional: tus escuchas de cada disco |
| `YT_WORKERS` | Búsquedas de YouTube simultáneas (2 por defecto). Cada una suma unas 1700 búsquedas/h desde la misma IP |
| `SETTINGS_PASSWORD` | Panel de configuración ⚙ |
| `CHARTS_DATA_DIR` | Carpeta de datos (por defecto `data/`) |

## Si YouTube bloquea las búsquedas

Si responde «Sign in to confirm you're not a bot», la cola de YouTube se pausa 30 minutos y reintenta sola; si sigue bloqueado, la pausa se duplica hasta un máximo de 4 horas. La cola de Last.fm sigue avanzando. Si no se resuelve, exporta las cookies en formato Netscape a `data/cookies.txt` y pulsa ↻ en cualquier elemento para reintentar ya: solo se buscan los discos que faltan.

## Limitaciones

- Dos ediciones con títulos distintos («Beat» y «Beat (Remastered)») cuentan como discos distintos.
- En Discogs, los recopilatorios pueden incluir discos ajenos en los que el sello solo licenció una pista.
- Un sello de miles de referencias tarda horas: YouTube se consulta despacio a propósito.
- Los iconos de «ya lo tengo» vienen del servicio `ya_lo_tengo` (puerto 8780); sin él, simplemente no salen.

## Código

- `app.py`: servidor sin dependencias web, trabajos en segundo plano y SQLite (`data/charts_sellos.db`).
- `static/app.js`: la web.

## Bases propias primero

`base_propia.py` pregunta a mb_proxy (`/local/...`, variable `MB_BASE_URL`) qué saben ya las bases de datos de los demás
proyectos: fichas de sellos y artistas, portadas y vídeos. Solo se sale a Discogs, MusicBrainz, Cover Art Archive o YouTube
por lo que falte.
