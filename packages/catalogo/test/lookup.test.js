// El autocompletado de pelis y series, sin red: TMDB contesta lo que dice cada prueba.
import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { lookup } from '../server/lookup.js'

const { fetch } = globalThis
const { TMDB_API_KEY } = process.env
beforeEach(() => { process.env.TMDB_API_KEY = 'clave-de-prueba' })
afterEach(() => {
  globalThis.fetch = fetch
  if (TMDB_API_KEY === undefined) delete process.env.TMDB_API_KEY
  else process.env.TMDB_API_KEY = TMDB_API_KEY
})

/** Respuestas por ruta de la API de TMDB. Lo que no está da un 404. */
function tmdb(respuestas) {
  globalThis.fetch = async (url) => {
    const cuerpo = respuestas[new URL(url).pathname.replace('/3', '')]
    return new Response(JSON.stringify(cuerpo ?? {}), { status: cuerpo ? 200 : 404 })
  }
}

test('de una peli trae también dirección, duración, géneros, frase y fotograma', async () => {
  tmdb({
    '/search/movie': { results: [{ id: 593, title: 'Solaris', original_title: 'Солярис', release_date: '1972-09-26', overview: 'Un océano que piensa.', poster_path: '/cartel.jpg' }] },
    '/movie/593': {
      id: 593, title: 'Solaris', original_title: 'Солярис', release_date: '1972-09-26', overview: 'Un océano que piensa.', poster_path: '/cartel.jpg',
      backdrop_path: '/fotograma.jpg', runtime: 167, tagline: '', genres: [{ id: 18, name: 'Drama' }, { id: 878, name: 'Ciencia ficción' }],
      credits: { crew: [{ job: 'Editor', name: 'Lyudmila Feiginova' }, { job: 'Director', name: 'Andréi Tarkovski' }] }, external_ids: { imdb_id: 'tt0069293' },
    },
  })
  assert.deepEqual(await lookup('film', 'solaris'), [{
    title: 'Solaris', original_title: 'Солярис', creator: 'Andréi Tarkovski', synopsis: 'Un océano que piensa.', year: 1972,
    cover_url: 'https://image.tmdb.org/t/p/w500/cartel.jpg',
    external_ids: { tmdb: 593, imdb: 'tt0069293' },
    meta: { genres: ['Drama', 'Ciencia ficción'], runtime: 167, backdrop_url: 'https://image.tmdb.org/t/p/w1280/fotograma.jpg' },
  }])
})

test('de una serie, quién la creó, temporadas y capítulos', async () => {
  tmdb({
    '/search/tv': { results: [{ id: 1, name: 'Utopia' }] },
    '/tv/1': { id: 1, name: 'Utopia', original_name: 'Utopia', first_air_date: '2013-01-15', created_by: [{ name: 'Dennis Kelly' }], number_of_seasons: 2, number_of_episodes: 12, genres: [] },
  })
  const [serie] = await lookup('series', 'utopia')
  assert.equal(serie.creator, 'Dennis Kelly')
  assert.equal(serie.year, 2013)
  assert.deepEqual(serie.meta, { seasons: 2, episodes: 12 })
})

test('si la página de una peli no contesta, vale lo que dice la búsqueda', async () => {
  tmdb({ '/search/movie': { results: [{ id: 7, title: 'Stalker', original_title: 'Сталкер', release_date: '1979-05-25', overview: 'La Zona.' }] } })
  const [peli] = await lookup('film', 'stalker')
  assert.deepEqual([peli.title, peli.creator, peli.year, peli.synopsis, peli.meta], ['Stalker', '', 1979, 'La Zona.', {}])
})

test('sin clave dice qué hace falta', async () => {
  delete process.env.TMDB_API_KEY
  await assert.rejects(lookup('film', 'solaris'), { status: 503, message: /TMDB_API_KEY/ })
})
