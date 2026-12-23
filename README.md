# Password Insights

A Dynamic Action plug-in for Oracle APEX 26.1 and later that gives live feedback on native Password items while the user types: a strength meter, a checklist of password rules, a Caps Lock warning, a confirmation match and warnings for common passwords or passwords that contain the username.

The password never leaves the browser.

## Requirements

- Oracle APEX **26.1 or later**.
- No database objects: the JavaScript and CSS ship inside the plug-in.

## Installation

1. In App Builder, go to **Import**.
2. Choose `dist/dynamic_action_plugin_password_insights.sql`, set File Type to **Plug-in**, and click Next.
3. Pick the target application and click **Install**.

## Usage

1. Create a Dynamic Action with event **Page Load**.
2. Add the action **Password Insights** and choose a **Preset**.
3. Set **Affected Elements** to the Password item.

## Presets

| Preset | Rules |
|---|---|
| Basic | At least 8 characters, with a letter and a number. |
| Strong | At least 12 characters, with an uppercase letter, a lowercase letter, a number and a symbol, and no more than 2 identical characters in a row. |
| Custom | The rules you set in Minimum Length, Require Uppercase, Require Lowercase, Require Number, Require Symbol and Maximum Repeated Characters. |

## Other attributes

| Attribute | Default | Description |
|---|---|---|
| Show Strength Meter | Yes | 4-level bar: Weak, Fair, Good, Strong. While a rule fails, the level is at most Fair. |
| Show Rules Checklist | Yes | Each rule, marked as met or not met while the user types. |
| Caps Lock Warning | Yes | Warning while Caps Lock is on and the item has focus. |
| Confirm Item | | Item where the user repeats the password. Shows whether both values match. |
| Disallow Username Item | | Item holding the username. The password fails when it contains it (case-insensitive, 3 characters or more). |
| Check Common Passwords | Yes | Rejects a short built-in list of common passwords and simple variants such as `Password123!` or `P@ssw0rd`. |

## Event

The custom event `password-insights-change` fires on the Password item when the page loads and whenever its result changes. In a Dynamic Action on that event, `this.data` is:

```json
{ "score": 3, "level": "good", "valid": true, "failedRules": [], "matches": true }
```

- `score`: 0 (empty) to 4. `level`: `none`, `weak`, `fair`, `good` or `strong`.
- `valid`: every rule is met and, with a Confirm Item, both values match.
- `failedRules`: ids of the rules not met, such as `minLength`, `uppercase`, `symbol`, `notCommon` or `notUsername`.
- `matches`: `true` or `false` with a Confirm Item, otherwise `null`.

For example, use a client-side condition `this.data.valid === true` to enable the submit button only when the password is valid.

## Translations

Every label can be translated with Text Messages in Shared Components, with **Used in JavaScript** set to On. The names start with `PASSWORD_INSIGHTS.` (`%0` is a value such as the minimum length):

| Name | Default text |
|---|---|
| `STRENGTH` | `Password strength: %0` |
| `LEVEL_WEAK`, `LEVEL_FAIR`, `LEVEL_GOOD`, `LEVEL_STRONG` | `Weak`, `Fair`, `Good`, `Strong` |
| `RULES_LABEL` | `Password requirements` |
| `RULE_MIN_LENGTH` | `At least %0 characters` |
| `RULE_LETTER`, `RULE_UPPERCASE`, `RULE_LOWERCASE` | `A letter`, `An uppercase letter`, `A lowercase letter` |
| `RULE_NUMBER`, `RULE_SYMBOL` | `A number`, `A symbol` |
| `RULE_MAX_REPEATED` | `No more than %0 identical characters in a row` |
| `RULE_NOT_COMMON` | `Not a commonly used password` |
| `RULE_NOT_USERNAME` | `Does not contain the username` |
| `RULE_MET`, `RULE_NOT_MET` | `met`, `not met` (read by screen readers) |
| `CAPS_LOCK` | `Caps Lock is on` |
| `MATCH`, `NO_MATCH` | `Passwords match`, `Passwords do not match` |

## Notes

- This is user guidance only: always enforce the password rules on the server as well, for example in a validation or in your authentication package.
- The common password list is short and built in. It does not replace a server-side check against a breached-password list.

## Project structure

```
src/        APEXlang source: plugin.apx, custom-attributes.apx, static-files/
dist/       Plug-in export, ready to import
tests/      Unit tests for the password rules and strength score
```

Run the tests with Node.js; no dependencies are needed:

```
node tests/evaluate.test.js
```

## Authors and support

Password Insights is created and maintained by [Waykitech](https://github.com/Waykitech).
Report bugs and request features through [GitHub issues](https://github.com/Waykitech/Password-Insights/issues).

For other questions, contact us or follow our work:

- Website: [waykitech.com](https://waykitech.com)
- Email: [info@waykitech.com](mailto:info@waykitech.com)
- LinkedIn: [Waykitech](https://www.linkedin.com/company/waykitech/)
- YouTube: [@Waykitech](https://www.youtube.com/@Waykitech)
- X: [@Waykitech](https://x.com/Waykitech)

## License

[MIT](LICENSE). Copyright (c) 2026 Waykitech.

The JavaScript and CSS files begin with a one-line license banner (`/*! ... */`). Keep it when you copy or minify the files, as the MIT License requires the copyright notice to be preserved.
