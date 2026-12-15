# The Tithe

A dark-fantasy side-scroller about a river that keeps accounts.

Every seventh year the town of Drusk holds a drawing, and whoever is drawn walks into the river. That is the tithe, and the river has always been paid. When Ysra Vane was twelve the crier read out her name, and by morning the tally said somebody else's. Now she collects for the Exchequer, a name that is in no book on the river, and the tally on her back is warm whenever something is owed.

Four parts, 63 story levels and three optional fights off the path:

| Part | |
|---|---|
| I. The Collector | The Exchequer's collector walks the river road to a counting room that should not exist |
| II. The Drawing | The tollhouse, the drawing, and the reeve who read the tally |
| III. The Assay | The capital, where the Assay Office underwrites every tithe on the river |
| IV. The Mouth | Down to the sea, where every river's books are kept |

Between the story levels it is an open world: one long road you can dig, build and craft along, with a home to come back to, a day and night, and things that come up out of the river at night.

## Play

- **Android:** download the APK from [Releases](../../releases).
- **Browser / desktop:** `npm ci && npm run dev`, then open the printed address.

## The living world

Fire spreads through what burns and burns it away; rain and water stop it, and wind leans it. A blow breaks crates, cuts ropes (dropping what they hold), tips braziers and rolls casks. Casks burst into oil, and oil goes up. A thrown blade passing through a flame carries it. Men standing in fire panic and run. Men who haven't seen you take double damage, and brush hides you. Ladders climb, mud drags, oil slips, rotten boards give way.

Flood stones hidden in each level, the river's own receipts, steady you when you touch them. Later in the story, what you have banked at them is what your spells spend.

## Controls

| Action | Keyboard | Xbox pad | Touch |
|---|---|---|---|
| Move | A/D or ←/→ | Left stick | ◀ ▶ |
| Jump | W / Space | A | ⤒ |
| Strike: three swings chain; hold after a swing and release for a heavy blow | J | X | ⚔ |
| Dodge: cancels a swing, one in the air; through a blow it's a counter | L | B | ⟲ |
| Use slot (bolts, tools) | K / left click | RT | Tap the world |
| Aim | Arrows / mouse | Right stick | Tap |
| Hotbar | 1-0 / wheel | LB / RB | Tap a slot |
| Potion | Q | R3 | Hotbar slot |
| Craft | E | Y | CRAFT |
| Home | H | LT | HOME |
| Ysra, journal, records | I | L3 | YSRA |
| Doors, flood stones, furniture | S / ↓ | D-pad down | Tap the prompt |
| Climb a ladder | W / S | D-pad up / down | Hold jump |
| Skip a scene | Esc | Menu | |

## Build

Phaser 4, TypeScript and Capacitor. Every sprite, boss and backdrop is drawn in code.

```sh
npm ci
npm run dev            # play in the browser
npm run build          # typecheck and bundle to dist/
npm run android:apk    # debug APK (needs the Android SDK)
```

For a signed release, copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your own key.

### Tests

The browser suite drives the real game in headless Chromium over CDP, and a bot plays every story level in order:

```sh
npm run dev -- --port 5288 &
chromium --headless=new --remote-debugging-port=9344 --use-gl=swiftshader --enable-unsafe-swiftshader about:blank &
POGO_URL=http://localhost:5288 CDP_URL=http://127.0.0.1:9344 npm run test:browser
```

Start Chromium with the WebGL flags: without them the game falls back to the canvas renderer, and the lighting checks can't read pixels.

## Content

The Tithe is grim. There are massacres, drownings and body horror, and children are drawn by lot. There is no sexual content.

## License

Code: GPL-3.0 (`LICENSE`). Music: CC BY-SA 4.0 (`LICENSE-MUSIC`).
