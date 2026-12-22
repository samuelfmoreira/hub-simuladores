'use strict';
/**
 * Certificado HTTPS próprio (autoassinado) para a página de realidade virtual.
 *
 * Por que existe: o navegador do celular só entrega o giroscópio (e o modo imersivo) a páginas abertas por HTTPS.
 * O simulador roda na rede local, sem domínio, então não há como ter um certificado de autoridade pública:
 * ele gera o seu, e o celular mostra uma vez o aviso "a conexão não é particular" (Avançado ▸ Continuar).
 *
 * Sem dependências: a chave vem do módulo crypto do Node e o certificado X.509 é montado aqui, em DER.
 * Chave EC P-256, assinatura ECDSA com SHA-256, validade de 397 dias, nomes alternativos = IPs deste PC + localhost.
 */
const crypto = require('crypto');
const os = require('os');

// ---------------------------------------------------------------- DER (ASN.1) mínimo
function tam(n) { if (n < 0x80) return Buffer.from([n]); const b = []; while (n > 0) { b.unshift(n & 0xff); n >>= 8; } return Buffer.from([0x80 | b.length, ...b]); }
const tlv = (tag, ...partes) => { const c = Buffer.concat(partes); return Buffer.concat([Buffer.from([tag]), tam(c.length), c]); };
const seq = (...p) => tlv(0x30, ...p), conj = (...p) => tlv(0x31, ...p);
const inteiro = (buf) => { let b = Buffer.from(buf); while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.subarray(1); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return tlv(0x02, b); };
const oid = (txt) => { const n = txt.split('.').map(Number), b = [n[0] * 40 + n[1]]; for (const v of n.slice(2)) { const g = [v & 0x7f]; let r = v >> 7; while (r > 0) { g.unshift((r & 0x7f) | 0x80); r >>= 7; } b.push(...g); } return tlv(0x06, Buffer.from(b)); };
const utf8 = (s) => tlv(0x0c, Buffer.from(s, 'utf8')), octeto = (b) => tlv(0x04, b), bits = (b) => tlv(0x03, Buffer.from([0]), b), bool = (v) => tlv(0x01, Buffer.from([v ? 0xff : 0]));
const utc = (d) => tlv(0x17, Buffer.from(d.toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z', 'ascii'));   // AAMMDDHHMMSSZ (vale até 2049)

/** endereços IPv4 deste computador na rede (sem o 127.0.0.1), com o nome da placa */
function ipsDoPc() {
  const l = []; const redes = os.networkInterfaces();
  for (const nome of Object.keys(redes)) for (const r of redes[nome] || []) if ((r.family === 'IPv4' || r.family === 4) && !r.internal && !/^169\.254\./.test(r.address)) l.push({ ip: r.address, placa: nome });
  return l;
}

/** gera { chave, cert } em PEM; ips = lista de IPv4 que entram como nome alternativo; nome = o que aparece no aviso do celular */
function gerar(ips, dias = 397, nome = 'Simulador (HUB de Simuladores)') {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const ecdsaSha256 = seq(oid('1.2.840.10045.4.3.2'));
  const dn = seq(conj(seq(oid('2.5.4.3'), utf8(String(nome).slice(0, 60)))), conj(seq(oid('2.5.4.10'), utf8('Simulador didatico - rede local'))));
  const agora = Date.now(), de = new Date(agora - 24 * 3600e3), ate = new Date(agora + dias * 24 * 3600e3);
  const nomesAlt = [tlv(0x82, Buffer.from('localhost', 'ascii')), tlv(0x87, Buffer.from([127, 0, 0, 1]))];
  for (const ip of ips) if (/^\d+\.\d+\.\d+\.\d+$/.test(ip) && ip !== '127.0.0.1') nomesAlt.push(tlv(0x87, Buffer.from(ip.split('.').map(Number))));
  const extensoes = seq(
    seq(oid('2.5.29.19'), bool(true), octeto(seq())),                                         // basicConstraints: não é autoridade certificadora
    seq(oid('2.5.29.15'), bool(true), octeto(tlv(0x03, Buffer.from([7, 0x80])))),             // keyUsage: digitalSignature
    seq(oid('2.5.29.37'), octeto(seq(oid('1.3.6.1.5.5.7.3.1')))),                             // extKeyUsage: serverAuth
    seq(oid('2.5.29.17'), octeto(seq(...nomesAlt))));                                         // subjectAltName
  const tbs = seq(tlv(0xa0, inteiro([2])), inteiro(Buffer.concat([Buffer.from([0x01]), crypto.randomBytes(8)])), ecdsaSha256, dn, seq(utc(de), utc(ate)), dn,
    publicKey.export({ type: 'spki', format: 'der' }), tlv(0xa3, extensoes));
  const der = seq(tbs, ecdsaSha256, bits(crypto.sign('sha256', tbs, privateKey)));
  const pem = '-----BEGIN CERTIFICATE-----\n' + der.toString('base64').replace(/(.{64})/g, '$1\n').trim() + '\n-----END CERTIFICATE-----\n';
  return { chave: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert: pem, ips: ips.slice(), ate: ate.getTime() };
}

/** o certificado guardado ainda serve? (não venceu, falta mais de 30 dias e cobre todos os IPs de agora) */
function serve(guardado, ips) {
  if (!guardado || !guardado.chave || !guardado.cert || !Array.isArray(guardado.ips)) return false;
  if (!(guardado.ate > Date.now() + 30 * 24 * 3600e3)) return false;
  return ips.every((ip) => guardado.ips.includes(ip));
}

module.exports = { gerar, serve, ipsDoPc };
