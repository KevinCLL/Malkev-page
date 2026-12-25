// Autocompletado al añadir cosas a la colección: buscas por título y se rellenan los datos.
// Devuelve candidatos con la forma de la tabla items (title, original_title, creator, year, synopsis,
// cover_url, color, external_ids, meta). Open Library y AniList no necesitan clave. TMDB necesita TMDB_API_KEY y BGG puede pedir BGG_TOKEN.

const TIMEOUT_MS = 8000

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`${new URL(url).host} respondió ${res.status}`)
  return res.json()
}

async function books(q) {
  const data = await getJson(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=8&fields=title,author_name,first_publish_year,cover_i,number_of_pages_median,key`
  )
  return (data.docs || []).map((d) => ({
    title: d.title,
    creator: (d.author_name || [])[0] || '',
    year: d.first_publish_year || null,
    cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : null,
    external_ids: { openlibrary: d.key },
    meta: d.number_of_pages_median ? { pages: d.number_of_pages_median } : {},
  }))
}

async function manga(q) {
  const query = `query ($q: String) {
    Page(perPage: 8) {
      media(search: $q, type: MANGA) {
        id title { romaji english native } startDate { year } volumes description(asHtml: false)
        coverImage { large color }
        staff(perPage: 1, sort: RELEVANCE) { nodes { name { full } } }
      }
    }
  }`
  const data = await getJson('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { q } }),
  })
  return (data.data?.Page?.media || []).map((m) => ({
    title: m.title.english || m.title.romaji,
    original_title: m.title.native || null,
    synopsis: (m.description || '').replace(/<[^>]+>/g, '').trim(),
    creator: m.staff?.nodes?.[0]?.name?.full || '',
    year: m.startDate?.year || null,
    cover_url: m.coverImage?.large || null,
    color: m.coverImage?.color || null,
    external_ids: { anilist: m.id },
    meta: m.volumes ? { volumes_total: m.volumes } : {},
  }))
}

async function tmdb(kind, q) {
  const key = process.env.TMDB_API_KEY
  if (!key) {
    const err = new Error('Para buscar pelis y series hace falta una clave gratuita de TMDB en TMDB_API_KEY.')
    err.status = 503
    throw err
  }
  const type = kind === 'series' ? 'tv' : 'movie'
  // Admite tanto la clave v3 como el token v4 (que empieza por "eyJ").
  const isBearer = key.startsWith('eyJ')
  const get = (path, params) => {
    const qs = new URLSearchParams({ language: 'es-ES', ...params, ...(isBearer ? {} : { api_key: key }) })
    return getJson(`https://api.themoviedb.org/3${path}?${qs}`, isBearer ? { headers: { Authorization: `Bearer ${key}` } } : {})
  }
  const { results = [] } = await get(`/search/${type}`, { query: q })
  // La búsqueda no dice quién la dirige ni cuánto dura: eso está en la página de cada una. Si alguna falla, vale lo que hay.
  return Promise.all(results.slice(0, 8).map(async (found) => {
    const r = await get(`/${type}/${found.id}`, { append_to_response: 'credits,external_ids' }).catch(() => found)
    const title = r.title || r.name
    const original = r.original_title || r.original_name
    const people = kind === 'series' ? r.created_by : r.credits?.crew?.filter((c) => c.job === 'Director')
    return {
      title,
      original_title: original !== title ? original : null,
      creator: (people || []).slice(0, 2).map((p) => p.name).join(', '),
      synopsis: r.overview || '',
      year: Number((r.release_date || r.first_air_date || '').slice(0, 4)) || null,
      cover_url: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null,
      external_ids: withValue({ tmdb: r.id, imdb: r.external_ids?.imdb_id }),
      // Con los nombres que usan los importadores: de aquí salen los créditos y el fotograma de la sala de cine.
      meta: withValue({
        genres: r.genres?.map((g) => g.name),
        runtime: r.runtime,
        tagline: r.tagline,
        seasons: r.number_of_seasons,
        episodes: r.number_of_episodes,
        backdrop_url: r.backdrop_path && `https://image.tmdb.org/t/p/w1280${r.backdrop_path}`,
      }),
    }
  }))
}

const withValue = (fields) => Object.fromEntries(Object.entries(fields).filter(([, v]) => (Array.isArray(v) ? v.length : v)))

function xmlAttr(xml, tag, attr = 'value') {
  const m = xml.match(new RegExp(`<${tag}[^>]*\\b${attr}="([^"]*)"`))
  return m ? decodeXml(m[1]) : null
}

function decodeXml(s) {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
}

async function boardgames(q) {
  const headers = process.env.BGG_TOKEN ? { Authorization: `Bearer ${process.env.BGG_TOKEN}` } : {}
  const get = async (url) => {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (res.status === 401 || res.status === 403) {
      const err = new Error('BoardGameGeek pide un token de aplicación: ponlo en BGG_TOKEN.')
      err.status = 503
      throw err
    }
    if (!res.ok) throw new Error(`boardgamegeek.com respondió ${res.status}`)
    return res.text()
  }
  const search = await get(`https://boardgamegeek.com/xmlapi2/search?type=boardgame&query=${encodeURIComponent(q)}`)
  const ids = [...search.matchAll(/<item[^>]*id="(\d+)"/g)].map((m) => m[1]).slice(0, 8)
  if (!ids.length) return []
  const things = await get(`https://boardgamegeek.com/xmlapi2/thing?id=${ids.join(',')}`)
  return things.split('</item>').filter((chunk) => chunk.includes('<item')).map((chunk) => {
    const image = chunk.match(/<image>([^<]*)<\/image>/)
    const designer = chunk.match(/<link type="boardgamedesigner"[^>]*value="([^"]*)"/)
    return {
      title: xmlAttr(chunk, 'name type="primary"'),
      creator: designer ? decodeXml(designer[1]) : '',
      year: Number(xmlAttr(chunk, 'yearpublished')) || null,
      cover_url: image ? image[1].trim() : null,
      external_ids: { bgg: Number(chunk.match(/<item[^>]*id="(\d+)"/)?.[1]) || null },
      meta: {
        players: `${xmlAttr(chunk, 'minplayers')}-${xmlAttr(chunk, 'maxplayers')}`,
        minutes: Number(xmlAttr(chunk, 'playingtime')) || null,
      },
    }
  })
}

export async function lookup(kind, q) {
  switch (kind) {
    case 'book':
    case 'rpg': return books(q)
    case 'manga': return manga(q)
    case 'film':
    case 'series': return tmdb(kind, q)
    case 'boardgame': return boardgames(q)
    case 'videogame': {
      const err = new Error('Todavía no hay autocompletado para videojuegos: rellénalo a mano.')
      err.status = 501
      throw err
    }
    default: {
      const err = new Error(`Tipo desconocido: ${kind}`)
      err.status = 400
      throw err
    }
  }
}
