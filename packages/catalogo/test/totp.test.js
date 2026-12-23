// Pruebas sin base de datos: TOTP con los vectores del RFC 6238, base32 del RFC 4648, códigos de recuperación
// y la clave de IP que usan los límites.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromBase32, hotp, matchTotp, newRecoveryCode, newSecret, normalizeRecoveryCode, otpauthUri, stepAt, toBase32, totpAt } from '../server/totp.js'
import { fold, ipKey } from '../server/guard.js'

test('TOTP coincide con los vectores del RFC 6238 (SHA-1, 8 cifras)', () => {
  const key = Buffer.from('12345678901234567890')
  const vectors = [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']]
  for (const [seconds, code] of vectors) assert.equal(hotp(key, Math.floor(seconds / 30), 8), code, `T=${seconds}`)
})

test('base32 según el RFC 4648 y claves de 160 bits', () => {
  for (const [text, b32] of [['f', 'MY'], ['fo', 'MZXQ'], ['foo', 'MZXW6'], ['foob', 'MZXW6YQ'], ['fooba', 'MZXW6YTB'], ['foobar', 'MZXW6YTBOI']]) {
    assert.equal(toBase32(Buffer.from(text)), b32)
    assert.equal(fromBase32(b32).toString(), text)
  }
  assert.equal(fromBase32('mzxw 6ytb-oi======').toString(), 'foobar', 'admite minúsculas, espacios, guiones y relleno')
  const secret = newSecret()
  assert.equal(secret.length, 32)
  assert.equal(fromBase32(secret).length, 20)
  assert.throws(() => fromBase32('MZXW1'), /base32/)
})

test('el código vale en su paso y en los vecinos, pero no dos veces', () => {
  const secret = newSecret()
  const now = Date.now()
  const step = stepAt(now)
  const at = (s) => hotp(fromBase32(secret), s)
  assert.equal(matchTotp(secret, at(step), { now }), step)
  assert.equal(matchTotp(secret, at(step - 1), { now }), step - 1, 'el reloj del móvil puede ir 30 s tarde')
  assert.equal(matchTotp(secret, at(step + 1), { now }), step + 1, 'o 30 s adelantado')
  assert.equal(matchTotp(secret, at(step - 2), { now }), null)
  assert.equal(matchTotp(secret, at(step), { now, after: step }), null, 'un código ya usado no vuelve a valer')
  assert.equal(matchTotp(secret, at(step + 1), { now, after: step }), step + 1)
  assert.equal(matchTotp(secret, `${at(step).slice(0, 3)} ${at(step).slice(3)}`, { now }), step, 'se aceptan espacios')
  assert.equal(matchTotp(secret, '12345', { now }), null)
  assert.equal(totpAt(secret, now), at(step))
})

test('URI otpauth para las apps de códigos', () => {
  const uri = otpauthUri('MZXW6YTBOI', 'capitán')
  assert.equal(uri, 'otpauth://totp/Malkevnia:capit%C3%A1n?secret=MZXW6YTBOI&issuer=Malkevnia&algorithm=SHA1&digits=6&period=30')
})

test('códigos de recuperación: 12 caracteres legibles, se escriban como se escriban', () => {
  const codes = new Set(Array.from({ length: 200 }, newRecoveryCode))
  assert.equal(codes.size, 200)
  for (const code of codes) assert.match(code, /^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/)
  assert.equal(normalizeRecoveryCode(' AB2C-dE3f-GH4J '), 'ab2cde3fgh4j')
})

test('la clave de IP agrupa IPv6 por /64 y entiende IPv4 escrita como IPv6', () => {
  assert.equal(ipKey('203.0.113.7'), '203.0.113.7')
  assert.equal(ipKey('::ffff:203.0.113.7'), '203.0.113.7')
  assert.equal(ipKey('2001:db8:1:2::1'), '2001:db8:1:2::/64')
  assert.equal(ipKey('2001:0DB8:0001:0002:ffff:eeee:dddd:cccc'), '2001:db8:1:2::/64')
  assert.equal(ipKey('2001:db8::1'), '2001:db8:0:0::/64')
  assert.equal(ipKey('fe80::1%eth0'), 'fe80:0:0:0::/64')
  assert.notEqual(ipKey('2001:db8:1:3::1'), ipKey('2001:db8:1:2::1'))
})

test('las palabras vetadas se comparan sin mayúsculas ni tildes', () => {
  assert.equal(fold('CASÍNO Ñandú'), 'casino nandu')
})
