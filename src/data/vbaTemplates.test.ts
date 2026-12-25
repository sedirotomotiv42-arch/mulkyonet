import test from 'node:test';
import assert from 'node:assert/strict';
import { SIMPLE_VBA_CODE } from './vbaTemplates';

test('SIMPLE_VBA_CODE is 100% pure 7-bit ASCII (zero Turkish encoding corruption on Windows Excel)', () => {
  for (let i = 0; i < SIMPLE_VBA_CODE.length; i++) {
    const code = SIMPLE_VBA_CODE.charCodeAt(i);
    assert.ok(
      code <= 127,
      `Found non-ASCII character "${SIMPLE_VBA_CODE[i]}" (code ${code}) at index ${i}`
    );
  }
});

test('SIMPLE_VBA_CODE contains only the 6 simple user macros and is cleanly balanced', () => {
  const required = [
    'Public Sub ButonlariOlustur()',
    'Public Sub OdemeGir()',
    'Public Sub SenetGir()',
    'Public Sub YeniDonemEkle()',
    'Public Sub MulkuBosalt()',
    'Public Sub OdemeDetayiYazdir()',
    'Public Sub YeniMulkEkle()',
  ];
  for (const sig of required) {
    assert.ok(SIMPLE_VBA_CODE.includes(sig), `Missing required macro: ${sig}`);
  }
  assert.ok(!SIMPLE_VBA_CODE.includes('${'), 'Found uninterpolated ${ expression');
  assert.equal(SIMPLE_VBA_CODE.match(/\b(L_|S_)[A-Z0-9_]+\b/g), null, 'Found leaked template constant');

  const lines = SIMPLE_VBA_CODE.split(/\r?\n/);
  const declared = new Set<string>();
  let subOpen = 0;
  let fnOpen = 0;
  let withOpen = 0;
  let forOpen = 0;
  let doOpen = 0;
  let ifOpen = 0;

  const strip = (s: string) => {
    let out = '';
    let inStr = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') {
        inStr = !inStr;
        continue;
      }
      if (c === "'" && !inStr) break;
      if (!inStr) out += c;
    }
    return out;
  };

  for (const raw of lines) {
    const pm = raw.match(/^\s*(?:Public\s+|Private\s+)?(?:Sub|Function)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/i);
    if (pm) declared.add(pm[1].toLowerCase());

    const clean = strip(raw).trim();
    if (!clean) continue;
    for (const st of clean.split(':').map((x) => x.trim()).filter(Boolean)) {
      if (/^(?:Public\s+|Private\s+)?Sub\s+/i.test(st)) subOpen++;
      else if (/^End\s+Sub\b/i.test(st)) subOpen--;
      else if (/^(?:Public\s+|Private\s+)?Function\s+/i.test(st)) fnOpen++;
      else if (/^End\s+Function\b/i.test(st)) fnOpen--;
      else if (/^With\s+/i.test(st)) withOpen++;
      else if (/^End\s+With\b/i.test(st)) withOpen--;
      else if (/^For\s+/i.test(st)) forOpen++;
      else if (/^Next\b/i.test(st)) forOpen--;
      else if (/^Do\b/i.test(st)) doOpen++;
      else if (/^Loop\b/i.test(st)) doOpen--;
      else if (/^If\b/i.test(st) && /\bThen\s*$/i.test(st)) ifOpen++;
      else if (/^End\s+If\b/i.test(st)) ifOpen--;
    }
  }

  assert.equal(subOpen, 0, `Unbalanced Sub: ${subOpen}`);
  assert.equal(fnOpen, 0, `Unbalanced Function: ${fnOpen}`);
  assert.equal(withOpen, 0, `Unbalanced With: ${withOpen}`);
  assert.equal(forOpen, 0, `Unbalanced For: ${forOpen}`);
  assert.equal(doOpen, 0, `Unbalanced Do: ${doOpen}`);
  assert.equal(ifOpen, 0, `Unbalanced If: ${ifOpen}`);

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.trim().startsWith("'")) continue;
    const callRe = /\bCall\s+([A-Za-z_][A-Za-z0-9_]*)/g;
    let m: RegExpExecArray | null;
    while ((m = callRe.exec(strip(raw))) !== null) {
      assert.ok(declared.has(m[1].toLowerCase()), `Line ${i + 1} calls unknown procedure ${m[1]}`);
    }
    const btnMatch = raw.match(/ButonCiz\([^,]+,\s*"[^"]+",\s*"[^"]+",[^,]+,[^,]+,[^,]+,[^,]+,\s*"([^"]+)"/);
    if (btnMatch) {
      assert.ok(
        declared.has(btnMatch[1].toLowerCase()),
        `Line ${i + 1} button macro not found: ${btnMatch[1]}`
      );
    }
  }
});
