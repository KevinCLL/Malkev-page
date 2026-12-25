// Utilidades de texto: no necesitan base de datos.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeEntities, excerpt, slugify, stripHtml, wordCount } from '../server/lib/text.js'

test('la entradilla conserva los símbolos que el editor escribe como entidades', () => {
  assert.equal(stripHtml('<p>Dungeons &amp; Dragons</p><p>3 &lt; 5&nbsp;&gt; 2</p>'), 'Dungeons & Dragons 3 < 5 > 2')
  assert.equal(excerpt('<p>Dungeons &amp; Dragons, de a&ntilde;o en a&#241;o</p>'), 'Dungeons & Dragons, de año en año')
  assert.equal(wordCount('<p>Dungeons &amp; Dragons</p>'), 3)
})

test('entidades con nombre, numéricas y las que no existen', () => {
  assert.equal(decodeEntities('&Aacute;rbol &laquo;ping&uuml;ino&raquo; &#x1F680; &hellip;'), 'Árbol «pingüino» 🚀 …')
  assert.equal(decodeEntities('AT&T; y R&D'), 'AT&T; y R&D', 'lo que no es una entidad se queda como está')
  assert.equal(decodeEntities('a&#0;b&#xD800;c&#9999999;d'), 'a b c d', 'los códigos que no son un carácter no rompen nada')
  // Se traduce una sola vez: «&amp;lt;» es el texto «&lt;», no una etiqueta.
  assert.equal(stripHtml('<p>&amp;lt;b&amp;gt;</p>'), '&lt;b&gt;')
})

test('slugs sin tildes ni símbolos, y nunca vacíos', () => {
  assert.equal(slugify('¡El Año del Dragón!'), 'el-ano-del-dragon')
  assert.equal(slugify('***'), 'sin-titulo')
})
