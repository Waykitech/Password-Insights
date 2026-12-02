/*! Password Insights v1.0.0 | (c) Waykitech | MIT License */
var passwordInsights = (function () {
    'use strict';

    var EVENT_NAME = 'password-insights-change';
    var MESSAGE_PREFIX = 'PASSWORD_INSIGHTS.';
    var LEVELS = ['none', 'weak', 'fair', 'good', 'strong'];

    var DEFAULT_MESSAGES = {
        STRENGTH: 'Password strength: %0',
        LEVEL_WEAK: 'Weak',
        LEVEL_FAIR: 'Fair',
        LEVEL_GOOD: 'Good',
        LEVEL_STRONG: 'Strong',
        RULES_LABEL: 'Password requirements',
        RULE_MIN_LENGTH: 'At least %0 characters',
        RULE_LETTER: 'A letter',
        RULE_UPPERCASE: 'An uppercase letter',
        RULE_LOWERCASE: 'A lowercase letter',
        RULE_NUMBER: 'A number',
        RULE_SYMBOL: 'A symbol',
        RULE_MAX_REPEATED: 'No more than %0 identical characters in a row',
        RULE_NOT_COMMON: 'Not a commonly used password',
        RULE_NOT_USERNAME: 'Does not contain the username',
        RULE_MET: 'met',
        RULE_NOT_MET: 'not met',
        CAPS_LOCK: 'Caps Lock is on',
        MATCH: 'Passwords match',
        NO_MATCH: 'Passwords do not match'
    };

    var RULE_MESSAGES = {
        minLength: 'RULE_MIN_LENGTH',
        letter: 'RULE_LETTER',
        uppercase: 'RULE_UPPERCASE',
        lowercase: 'RULE_LOWERCASE',
        number: 'RULE_NUMBER',
        symbol: 'RULE_SYMBOL',
        maxRepeated: 'RULE_MAX_REPEATED',
        notCommon: 'RULE_NOT_COMMON',
        notUsername: 'RULE_NOT_USERNAME'
    };

    var PRESETS = {
        BASIC: { minLength: 8, letter: true, uppercase: false, lowercase: false, number: true, symbol: false, maxRepeated: 0 },
        STRONG: { minLength: 12, letter: false, uppercase: true, lowercase: true, number: true, symbol: true, maxRepeated: 2 }
    };

    var COMMON_PASSWORDS = [
        '123456', '1234567', '12345678', '123456789', '1234567890', '12345', '1234', '123123', '111111', '000000',
        '666666', '121212', '654321', '987654321', '112233', '123321', '159753', '147258369', '1q2w3e4r', '1q2w3e4r5t',
        'qwerty', 'qwertyuiop', 'qwerty123', 'qwe123', 'asdfgh', 'asdfghjkl', 'zxcvbnm', 'azerty', 'qazwsx', '1qaz2wsx',
        'password', 'passw0rd', 'pass', 'passwort', 'contrasena', 'contraseña', 'clave', 'secret', 'changeme', 'default',
        'admin', 'administrator', 'root', 'user', 'guest', 'login', 'test', 'demo', 'oracle', 'apex',
        'welcome', 'letmein', 'iloveyou', 'loveme', 'trustno', 'master', 'access', 'shadow', 'superman', 'batman',
        'monkey', 'dragon', 'football', 'baseball', 'soccer', 'futbol', 'hockey', 'princess', 'sunshine', 'starwars',
        'michael', 'jordan', 'jennifer', 'charlie', 'thomas', 'daniel', 'jessica', 'ashley', 'hunter', 'killer',
        'freedom', 'whatever', 'computer', 'internet', 'samsung', 'google', 'secure', 'summer', 'winter', 'spring',
        'abc', 'abcdef', 'abcd', 'qwertz', 'hello', 'hola', 'teamo', 'mustang', 'flower', 'cheese'
    ];

    var COMMON_SET = (function () {
        var set = {};
        COMMON_PASSWORDS.forEach(function (p) { set[p] = true; });
        return set;
    }());

    var LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };

    var RE_LETTER = /\p{L}/u;
    var RE_UPPER = /\p{Lu}/u;
    var RE_LOWER = /\p{Ll}/u;
    var RE_DIGIT = /\p{Nd}/u;
    var RE_SYMBOL = /[^\p{L}\p{Nd}]/u;
    var RE_TRAILING_NON_LETTERS = /[^\p{L}]+$/u;

    var instances = {};

    function toInt(value, fallback) {
        var n = parseInt(value, 10);
        return isNaN(n) || n < 0 ? fallback : n;
    }

    function toBool(value) {
        return value === true || value === 'Y' || value === 'true';
    }

    function message(key, args) {
        var text;
        var fullKey = MESSAGE_PREFIX + key;
        if (typeof apex !== 'undefined' && apex.lang && apex.lang.hasMessage && apex.lang.hasMessage(fullKey)) {
            text = apex.lang.getMessage(fullKey);
        } else {
            text = DEFAULT_MESSAGES[key] || key;
        }
        return String(text).replace(/%(\d)/g, function (m, i) {
            return args && args[i] !== undefined ? String(args[i]) : m;
        });
    }

    function resolveRules(settings) {
        var s = settings || {};
        var preset = String(s.preset || 'STRONG').toUpperCase();
        var base = PRESETS[preset];
        var rules;
        if (base) {
            rules = {};
            Object.keys(base).forEach(function (k) { rules[k] = base[k]; });
        } else {
            rules = {
                minLength: toInt(s.minLength, 8),
                letter: false,
                uppercase: toBool(s.requireUppercase),
                lowercase: toBool(s.requireLowercase),
                number: toBool(s.requireNumber),
                symbol: toBool(s.requireSymbol),
                maxRepeated: toInt(s.maxRepeated, 0)
            };
        }
        rules.notCommon = s.checkCommon === undefined ? true : toBool(s.checkCommon);
        rules.notUsername = !!s.usernameItem;
        return rules;
    }

    function chars(text) {
        return Array.from(text);
    }

    function hasRunLongerThan(text, max) {
        var a = chars(text);
        var run = 1;
        for (var i = 1; i < a.length; i++) {
            run = a[i] === a[i - 1] ? run + 1 : 1;
            if (run > max) {
                return true;
            }
        }
        return false;
    }

    function hasSequence(text, size) {
        var a = chars(text.toLowerCase());
        var up = 1;
        var down = 1;
        for (var i = 1; i < a.length; i++) {
            var prev = a[i - 1];
            var cur = a[i];
            var alnum = /^[a-z0-9]$/.test(prev) && /^[a-z0-9]$/.test(cur);
            var diff = cur.charCodeAt(0) - prev.charCodeAt(0);
            up = alnum && diff === 1 ? up + 1 : 1;
            down = alnum && diff === -1 ? down + 1 : 1;
            if (up >= size || down >= size) {
                return true;
            }
        }
        return false;
    }

    function isCommonPassword(password) {
        var lower = password.toLowerCase();
        if (COMMON_SET[lower]) {
            return true;
        }
        var stripped = lower.replace(RE_TRAILING_NON_LETTERS, '');
        if (stripped.length >= 3 && COMMON_SET[stripped]) {
            return true;
        }
        var deleet = chars(stripped).map(function (c) { return LEET[c] || c; }).join('');
        if (deleet.length >= 3 && COMMON_SET[deleet]) {
            return true;
        }
        var deleetAll = chars(lower).map(function (c) { return LEET[c] || c; }).join('').replace(RE_TRAILING_NON_LETTERS, '');
        return deleetAll.length >= 3 && COMMON_SET[deleetAll] === true;
    }

    function containsUsername(password, username) {
        var u = String(username || '').trim().toLowerCase();
        return u.length >= 3 && password.toLowerCase().indexOf(u) !== -1;
    }

    function evaluate(password, rules, context) {
        var pwd = password == null ? '' : String(password);
        var r = rules || resolveRules({});
        var ctx = context || {};
        var length = chars(pwd).length;
        var filled = length > 0;
        var common = filled && r.notCommon && isCommonPassword(pwd);
        var hasUser = filled && r.notUsername && containsUsername(pwd, ctx.username);
        var checks = [];

        function add(id, met, args) {
            checks.push({ id: id, met: filled && met, args: args || [] });
        }

        if (r.minLength > 0) { add('minLength', length >= r.minLength, [r.minLength]); }
        if (r.letter) { add('letter', RE_LETTER.test(pwd)); }
        if (r.uppercase) { add('uppercase', RE_UPPER.test(pwd)); }
        if (r.lowercase) { add('lowercase', RE_LOWER.test(pwd)); }
        if (r.number) { add('number', RE_DIGIT.test(pwd)); }
        if (r.symbol) { add('symbol', RE_SYMBOL.test(pwd)); }
        if (r.maxRepeated > 0) { add('maxRepeated', !hasRunLongerThan(pwd, r.maxRepeated), [r.maxRepeated]); }
        if (r.notCommon) { add('notCommon', !common); }
        if (r.notUsername) { add('notUsername', !hasUser); }

        var failedRules = checks.filter(function (c) { return !c.met; }).map(function (c) { return c.id; });
        var rulesValid = filled && failedRules.length === 0;
        var score = 0;

        if (filled) {
            var classes = [RE_LOWER, RE_UPPER, RE_DIGIT, RE_SYMBOL].filter(function (re) { return re.test(pwd); }).length;
            var points = (length >= 8 ? 1 : 0) + (length >= 12 ? 1 : 0) + (length >= 16 ? 1 : 0) +
                (classes >= 3 ? 1 : 0) + (classes === 4 ? 1 : 0);
            if (hasRunLongerThan(pwd, 2)) { points--; }
            if (hasSequence(pwd, 4)) { points--; }
            score = Math.max(1, Math.min(4, points));
            if (common || hasUser) { score = 1; }
            if (!rulesValid) { score = Math.min(score, 2); }
        }

        var matches = null;
        if (ctx.hasConfirm) {
            var confirm = ctx.confirm == null ? '' : String(ctx.confirm);
            matches = confirm !== '' && confirm === pwd;
        }

        return {
            score: score,
            level: LEVELS[score],
            valid: rulesValid && matches !== false,
            rulesValid: rulesValid,
            failedRules: failedRules,
            matches: matches,
            checks: checks
        };
    }

    function publicState(state) {
        return {
            score: state.score,
            level: state.level,
            valid: state.valid,
            failedRules: state.failedRules.slice(),
            matches: state.matches
        };
    }

    function itemValue(name) {
        if (!name) {
            return '';
        }
        if (typeof apex !== 'undefined' && apex.item) {
            var v = apex.item(name).getValue();
            return v == null ? '' : String(v);
        }
        var el = document.getElementById(name);
        return el ? el.value : '';
    }

    function itemAnchor(id) {
        var $wrapper = $('#' + id + '_CONTAINER .t-Form-itemWrapper').first();
        if ($wrapper.length) {
            return $wrapper;
        }
        var $el = $('#' + id);
        var $parent = $el.parent();
        return $parent.find('button').length ? $parent : $el;
    }

    function addDescribedBy($el, id) {
        var list = ($el.attr('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (list.indexOf(id) === -1) {
            list.push(id);
        }
        $el.attr('aria-describedby', list.join(' '));
    }

    function removeDescribedBy($el, id) {
        var list = ($el.attr('aria-describedby') || '').split(/\s+/).filter(function (x) { return x && x !== id; });
        if (list.length) {
            $el.attr('aria-describedby', list.join(' '));
        } else {
            $el.removeAttr('aria-describedby');
        }
    }

    function buildUi(id, settings, rules) {
        var $box = $('<div>', { 'class': 'pwi pwi--empty', id: id + '_pwi' });
        var ui = { $box: $box };

        ui.$caps = $('<div>', { 'class': 'pwi-caps', 'aria-live': 'polite' })
            .append($('<span>', { 'class': 'pwi-caps__text' }));
        ui.$caps.prop('hidden', true);
        if (toBool(settings.capsLockWarning)) {
            $box.append(ui.$caps);
        }

        if (toBool(settings.showMeter)) {
            ui.$meter = $('<div>', { 'class': 'pwi-meter', 'aria-hidden': 'true' });
            for (var i = 0; i < 4; i++) {
                ui.$meter.append($('<span>', { 'class': 'pwi-meter__seg' }));
            }
            ui.$level = $('<div>', { 'class': 'pwi-level', id: id + '_pwi_level', 'aria-live': 'polite' });
            $box.append(ui.$meter, ui.$level);
        }

        if (toBool(settings.showChecklist)) {
            ui.$rules = $('<ul>', { 'class': 'pwi-rules', id: id + '_pwi_rules', 'aria-label': message('RULES_LABEL') });
            ui.ruleItems = {};
            evaluate('', rules, {}).checks.forEach(function (c) {
                var $li = $('<li>', { 'class': 'pwi-rule', 'data-rule': c.id })
                    .append($('<span>', { 'class': 'pwi-rule__icon', 'aria-hidden': 'true' }))
                    .append($('<span>', { 'class': 'pwi-rule__text' }).text(message(RULE_MESSAGES[c.id], c.args)))
                    .append($('<span>', { 'class': 'pwi-rule__state u-VisuallyHidden' }));
                ui.ruleItems[c.id] = $li;
                ui.$rules.append($li);
            });
            $box.append(ui.$rules);
        }

        return ui;
    }

    function setText($node, text) {
        if ($node.text() !== text) {
            $node.text(text);
        }
    }

    function render(inst, state, confirmValue) {
        var ui = inst.ui;
        ui.$box.toggleClass('pwi--empty', state.score === 0).attr('data-level', state.level);

        if (ui.$meter) {
            ui.$meter.children().each(function (i) {
                $(this).toggleClass('is-on', i < state.score);
            });
            setText(ui.$level, state.score === 0 ? '' : message('STRENGTH', [message('LEVEL_' + state.level.toUpperCase())]));
        }

        if (ui.$rules) {
            state.checks.forEach(function (c) {
                var $li = ui.ruleItems[c.id];
                if ($li) {
                    $li.toggleClass('is-met', c.met);
                    setText($li.children('.pwi-rule__state'), ' (' + message(c.met ? 'RULE_MET' : 'RULE_NOT_MET') + ')');
                }
            });
        }

        if (inst.$match) {
            var hasValue = confirmValue !== '';
            inst.$match.prop('hidden', !hasValue)
                .toggleClass('is-match', state.matches === true)
                .toggleClass('is-nomatch', state.matches === false);
            setText(inst.$match.children('.pwi-match__text'), hasValue ? message(state.matches ? 'MATCH' : 'NO_MATCH') : '');
        }
    }

    function update(id, force) {
        var inst = instances[id];
        if (!inst) {
            return;
        }
        var confirmValue = inst.confirmItem ? itemValue(inst.confirmItem) : '';
        var state = evaluate(itemValue(id), inst.rules, {
            username: itemValue(inst.usernameItem),
            hasConfirm: !!inst.confirmItem,
            confirm: confirmValue
        });
        render(inst, state, confirmValue);
        var pub = publicState(state);
        var signature = JSON.stringify(pub);
        inst.state = pub;
        if (force || signature !== inst.signature) {
            inst.signature = signature;
            if (typeof apex !== 'undefined' && apex.event) {
                apex.event.trigger(inst.el, EVENT_NAME, publicState(state));
            } else {
                $(inst.el).trigger(EVENT_NAME, [publicState(state)]);
            }
        }
    }

    function setCaps(inst, on) {
        if (inst.ui.$caps && inst.ui.$caps.parent().length) {
            inst.ui.$caps.prop('hidden', !on);
            setText(inst.ui.$caps.children('.pwi-caps__text'), on ? message('CAPS_LOCK') : '');
        }
    }

    function destroy(id) {
        var inst = instances[id];
        if (!inst) {
            return;
        }
        $(inst.el).off(inst.ns);
        if (inst.confirmItem) { $('#' + inst.confirmItem).off(inst.ns); }
        if (inst.usernameItem) { $('#' + inst.usernameItem).off(inst.ns); }
        if (inst.ui.$rules) { removeDescribedBy($(inst.el), inst.ui.$rules.attr('id')); }
        if (inst.$match && inst.confirmItem) { removeDescribedBy($('#' + inst.confirmItem), inst.$match.attr('id')); }
        inst.ui.$box.remove();
        if (inst.$match) { inst.$match.remove(); }
        delete instances[id];
    }

    function attach(el, settings, rules) {
        var id = el.id;
        if (!id) {
            return;
        }
        destroy(id);

        var $el = $(el);
        var ns = '.pwi_' + id.replace(/[^\w]/g, '_');
        var confirmItem = settings.confirmItem && settings.confirmItem !== id ? settings.confirmItem : null;
        var usernameItem = settings.usernameItem || null;
        var inst = {
            el: el,
            ns: ns,
            rules: rules,
            confirmItem: confirmItem,
            usernameItem: usernameItem,
            ui: buildUi(id, settings, rules),
            signature: null,
            state: null
        };

        itemAnchor(id).after(inst.ui.$box);
        if (inst.ui.$rules) {
            addDescribedBy($el, inst.ui.$rules.attr('id'));
        }

        if (confirmItem && document.getElementById(confirmItem)) {
            inst.$match = $('<div>', { 'class': 'pwi-match', id: confirmItem + '_pwi_match', 'aria-live': 'polite' })
                .append($('<span>', { 'class': 'pwi-match__text' }));
            inst.$match.prop('hidden', true);
            itemAnchor(confirmItem).after(inst.$match);
            addDescribedBy($('#' + confirmItem), inst.$match.attr('id'));
            $('#' + confirmItem).on('input' + ns + ' change' + ns, function () { update(id); });
        }

        if (usernameItem) {
            $('#' + usernameItem).on('input' + ns + ' change' + ns, function () { update(id); });
        }

        $el.on('input' + ns + ' change' + ns, function () { update(id); });
        $el.on('keydown' + ns + ' keyup' + ns, function (e) {
            var oe = e.originalEvent || e;
            if (oe.getModifierState) {
                setCaps(inst, oe.getModifierState('CapsLock'));
            }
        });
        $el.on('blur' + ns, function () { setCaps(inst, false); });

        instances[id] = inst;
        update(id, true);
    }

    function init(settings, daContext) {
        var s = settings || {};
        var rules = resolveRules(s);
        var $targets = daContext && daContext.affectedElements ? $(daContext.affectedElements) : $();
        $targets.each(function () {
            if (this.tagName === 'INPUT') {
                attach(this, s, rules);
            } else {
                $(this).find('input').each(function () {
                    if (this.type === 'password') {
                        attach(this, s, rules);
                    }
                });
            }
        });
    }

    function getState(itemName) {
        var inst = instances[itemName];
        return inst && inst.state ? JSON.parse(JSON.stringify(inst.state)) : null;
    }

    function refresh(itemName) {
        if (itemName) {
            update(itemName, true);
        } else {
            Object.keys(instances).forEach(function (id) { update(id, true); });
        }
    }

    return {
        init: init,
        evaluate: evaluate,
        resolveRules: resolveRules,
        getState: getState,
        refresh: refresh,
        destroy: destroy,
        EVENT_NAME: EVENT_NAME
    };
}());

if (typeof module === 'object' && module.exports) {
    module.exports = passwordInsights;
}
