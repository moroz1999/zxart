# zx-close-button

The one close / dismiss / remove control of the app. Every cross — dialog,
drawer, chip, cleared input, a close floating over a picture — is this
component, so they all look and behave alike; never build one from
`zx-button` and an icon.

| Input | Values | Use |
|---|---|---|
| `size` | `sm`, `md` (default), `lg`, `xl` | `sm` chips, `md` inline, `lg` dialog and drawer headers, `xl` floating over media |
| `round` | `boolean` | a light circular backing always shown, for a close floating over page content |
| `overlay` | `boolean` | a dark backing and a white cross, for a close floating over a picture or an emulator, where it must show on any colour |
| `(closed)` | `MouseEvent` | the click |

Over media the close is `size="xl"` with `overlay` (the picture gallery, the
emulator). Its colours are `--zx-close-button-overlay-*`, the same in both
themes since what lies under it can be any colour.
