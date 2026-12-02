'use strict';

const assert = require('assert');
const path = require('path');
const pwi = require(path.join(__dirname, '..', 'src', 'static-files', 'password-insights.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed++;
    } catch (e) {
        failed++;
        console.log('FAIL ' + name + '\n  ' + e.message);
    }
}

const STRONG = pwi.resolveRules({ preset: 'STRONG', checkCommon: true });
const BASIC = pwi.resolveRules({ preset: 'BASIC', checkCommon: true });

function ids(state) {
    return state.checks.map(c => c.id);
}

test('resolveRules defaults to STRONG', () => {
    const r = pwi.resolveRules({});
    assert.strictEqual(r.minLength, 12);
    assert.strictEqual(r.symbol, true);
    assert.strictEqual(r.maxRepeated, 2);
    assert.strictEqual(r.notCommon, true);
    assert.strictEqual(r.notUsername, false);
});

test('resolveRules preset is case-insensitive', () => {
    assert.strictEqual(pwi.resolveRules({ preset: 'basic' }).minLength, 8);
});

test('resolveRules BASIC', () => {
    assert.deepStrictEqual(ids(pwi.evaluate('', BASIC)), ['minLength', 'letter', 'number', 'notCommon']);
});

test('resolveRules STRONG rule order', () => {
    assert.deepStrictEqual(ids(pwi.evaluate('', STRONG)),
        ['minLength', 'uppercase', 'lowercase', 'number', 'symbol', 'maxRepeated', 'notCommon']);
});

test('resolveRules CUSTOM reads attributes', () => {
    const r = pwi.resolveRules({
        preset: 'CUSTOM', minLength: '10', requireUppercase: true, requireLowercase: false,
        requireNumber: 'Y', requireSymbol: false, maxRepeated: 3, checkCommon: false, usernameItem: 'P1_USER'
    });
    assert.deepStrictEqual(r, {
        minLength: 10, letter: false, uppercase: true, lowercase: false, number: true, symbol: false,
        maxRepeated: 3, notCommon: false, notUsername: true
    });
});

test('resolveRules CUSTOM invalid numbers fall back', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 'abc', maxRepeated: -1 });
    assert.strictEqual(r.minLength, 8);
    assert.strictEqual(r.maxRepeated, 0);
});

test('CUSTOM minLength 0 and maxRepeated 0 add no rule', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 0, maxRepeated: 0, checkCommon: false });
    assert.deepStrictEqual(ids(pwi.evaluate('x', r)), []);
});

test('empty password: score 0, invalid, all rules failed', () => {
    const s = pwi.evaluate('', STRONG);
    assert.strictEqual(s.score, 0);
    assert.strictEqual(s.level, 'none');
    assert.strictEqual(s.valid, false);
    assert.strictEqual(s.failedRules.length, 7);
});

test('null password treated as empty', () => {
    assert.strictEqual(pwi.evaluate(null, STRONG).score, 0);
});

test('strong valid password', () => {
    const s = pwi.evaluate('Tr0ub4dor&3x', STRONG);
    assert.deepStrictEqual(s.failedRules, []);
    assert.strictEqual(s.valid, true);
    assert.strictEqual(s.score, 4);
    assert.strictEqual(s.level, 'strong');
});

test('score capped at 2 while rules fail', () => {
    const s = pwi.evaluate('correct horse battery staple', STRONG);
    assert.deepStrictEqual(s.failedRules, ['uppercase', 'number']);
    assert.strictEqual(s.score, 2);
    assert.strictEqual(s.valid, false);
});

test('long passphrase without caps rules scores good', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 16, checkCommon: true });
    const s = pwi.evaluate('correct horse battery staple', r);
    assert.strictEqual(s.valid, true);
    assert.strictEqual(s.score, 3);
});

test('short weak password', () => {
    const s = pwi.evaluate('abc', STRONG);
    assert.strictEqual(s.score, 1);
    assert.strictEqual(s.level, 'weak');
});

test('BASIC valid', () => {
    const s = pwi.evaluate('sunrise7x', BASIC);
    assert.strictEqual(s.valid, true);
    assert.strictEqual(s.score, 1);
});

test('BASIC letter rule accepts non-ASCII letters', () => {
    const s = pwi.evaluate('ñandú2026', BASIC);
    assert.ok(!s.failedRules.includes('letter'));
});

test('unicode upper/lower/symbol classes', () => {
    const s = pwi.evaluate('ÁrbolÑandú#2026', STRONG);
    assert.deepStrictEqual(s.failedRules, []);
});

test('space counts as symbol', () => {
    assert.ok(!pwi.evaluate('Abc def 1', STRONG).failedRules.includes('symbol'));
});

test('length counts code points (emoji)', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 3, checkCommon: false });
    assert.strictEqual(pwi.evaluate('😀😀', r).valid, false);
    assert.strictEqual(pwi.evaluate('😀😀😀', r).valid, true);
});

test('maxRepeated 2 rejects three identical in a row', () => {
    assert.ok(pwi.evaluate('Paaa$word1234', STRONG).failedRules.includes('maxRepeated'));
    assert.ok(!pwi.evaluate('Paa$sword1x2Q', STRONG).failedRules.includes('maxRepeated'));
});

test('repetition lowers score', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 0, checkCommon: false });
    assert.strictEqual(pwi.evaluate('Kq7#vbn2Lm9!', r).score, 4);
    assert.strictEqual(pwi.evaluate('Kq7#vbbb2Lm9!', r).score, 3);
});

test('sequence lowers score', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 0, checkCommon: false });
    assert.strictEqual(pwi.evaluate('Kq7#abcd2Lm9!', r).score, 3);
    assert.strictEqual(pwi.evaluate('Kq7#4321xLm9!', r).score, 3);
});

test('common passwords: exact, case, trailing digits and symbols', () => {
    ['password', 'Password', 'PASSWORD123', 'Password123!', 'qwerty', '123456', 'Welcome2026!'].forEach(p => {
        assert.ok(pwi.evaluate(p, STRONG).failedRules.includes('notCommon'), p);
    });
});

test('common passwords: leet variants', () => {
    ['P@ssw0rd', 'p@$$w0rd!', 'P4ssword2025#', 'Adm1n'].forEach(p => {
        assert.ok(pwi.evaluate(p, STRONG).failedRules.includes('notCommon'), p);
    });
});

test('common password forces weak even if long and varied', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 0, checkCommon: true });
    const s = pwi.evaluate('Password123!', r);
    assert.strictEqual(s.score, 1);
    assert.strictEqual(s.valid, false);
});

test('non-common password passes notCommon', () => {
    assert.ok(!pwi.evaluate('Glacier#Tulip42', STRONG).failedRules.includes('notCommon'));
});

test('checkCommon false disables common rule and penalty', () => {
    const r = pwi.resolveRules({ preset: 'CUSTOM', minLength: 0, checkCommon: false });
    const s = pwi.evaluate('Password123!', r);
    assert.ok(!ids(s).includes('notCommon'));
    assert.ok(s.score > 1);
});

test('username rule', () => {
    const r = pwi.resolveRules({ preset: 'STRONG', usernameItem: 'P1_USER' });
    const s = pwi.evaluate('Xx#JSmith2026q', r, { username: 'jsmith' });
    assert.ok(s.failedRules.includes('notUsername'));
    assert.strictEqual(s.score, 1);
    const ok = pwi.evaluate('Xx#Glacier2026q', r, { username: 'jsmith' });
    assert.ok(!ok.failedRules.includes('notUsername'));
    assert.strictEqual(ok.valid, true);
});

test('username shorter than 3 or empty is ignored', () => {
    const r = pwi.resolveRules({ preset: 'STRONG', usernameItem: 'P1_USER' });
    assert.ok(!pwi.evaluate('Xx#Glacier2026q', r, { username: 'la' }).failedRules.includes('notUsername'));
    assert.ok(!pwi.evaluate('Xx#Glacier2026q', r, { username: '' }).failedRules.includes('notUsername'));
});

test('confirm: null when no confirm item', () => {
    const s = pwi.evaluate('Tr0ub4dor&3x', STRONG, {});
    assert.strictEqual(s.matches, null);
    assert.strictEqual(s.valid, true);
});

test('confirm: empty confirm is not a match and invalidates', () => {
    const s = pwi.evaluate('Tr0ub4dor&3x', STRONG, { hasConfirm: true, confirm: '' });
    assert.strictEqual(s.matches, false);
    assert.strictEqual(s.valid, false);
    assert.strictEqual(s.rulesValid, true);
});

test('confirm: match and mismatch', () => {
    assert.strictEqual(pwi.evaluate('Tr0ub4dor&3x', STRONG, { hasConfirm: true, confirm: 'Tr0ub4dor&3x' }).valid, true);
    assert.strictEqual(pwi.evaluate('Tr0ub4dor&3x', STRONG, { hasConfirm: true, confirm: 'tr0ub4dor&3x' }).matches, false);
});

test('confirm: both empty is not a match', () => {
    assert.strictEqual(pwi.evaluate('', STRONG, { hasConfirm: true, confirm: '' }).matches, false);
});

test('result never contains the password', () => {
    const s = pwi.evaluate('Tr0ub4dor&3x', STRONG, { hasConfirm: true, confirm: 'Tr0ub4dor&3x', username: 'bob' });
    assert.ok(!JSON.stringify(s).includes('Tr0ub4dor'));
});

test('rule args carry thresholds', () => {
    const s = pwi.evaluate('', STRONG);
    assert.deepStrictEqual(s.checks.find(c => c.id === 'minLength').args, [12]);
    assert.deepStrictEqual(s.checks.find(c => c.id === 'maxRepeated').args, [2]);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
