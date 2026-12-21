# Tank Party

**▶ Play online: [tanky.rashidzia.dev](https://tanky.rashidzia.dev)**. Open it on a laptop or TV, then scan the QR code with your phones to join. No install needed.

A multiplayer tank battle you play with phones. Up to **8 players**: open the game on a big screen, everyone scans the QR code, and their phones become the controllers. Friends who are not in the room can open the same game on **their own screen** and play along from anywhere.

Four modes, four guns, seven arenas with high ground worth fighting for. No build step, no install, no accounts — plain HTML, CSS and JavaScript with Three.js.

![Six tanks fighting in Red Canyon](docs/screenshots/gameplay.jpg)

| Lobby: scan to join | Pick the battlefield |
|---|---|
| ![Lobby with QR code and room code](docs/screenshots/lobby.jpg) | ![Session setup: mode, map and length](docs/screenshots/setup.jpg) |

| Phone controller | Session ranking |
|---|---|
| <img src="docs/screenshots/phone-controller.jpg" alt="Phone controller with drive stick, aim pad and fire button" width="260"> | ![End-of-session ranking](docs/screenshots/results.jpg) |

| Frost Quarry | Red Canyon | Container Yard | Green Atoll |
|---|---|---|---|
| ![Frost Quarry](docs/screenshots/map-quarry.jpg) | ![Red Canyon](docs/screenshots/map-canyon.jpg) | ![Container Yard](docs/screenshots/map-yard.jpg) | ![Green Atoll](docs/screenshots/map-atoll.jpg) |

| Highland Pass | Dune Fortress | Harbour Works |
|---|---|---|
| ![Highland Pass](docs/screenshots/map-highland.jpg) | ![Dune Fortress](docs/screenshots/map-dunes.jpg) | ![Harbour Works](docs/screenshots/map-works.jpg) |

## Two ways to run it

| | **Online (Vercel)** | **Local (your PC)** |
|---|---|---|
| Start | Open your site, e.g. `https://tanks.yourdomain.com` | Double-click `start.bat` (or `node server.js`) |
| Phones join | Scan the QR code, or open `/pad` and type the room code | Scan the QR code (same Wi-Fi) |
| How phones connect | WebRTC, directly from phone to screen. The free PeerJS service only introduces them. | Through the small server on your PC |
| Internet needed | Yes, to join. After that, gameplay traffic goes over your Wi-Fi. | No |

The game picks the mode by itself. If the page can reach `server.js`, it uses local mode. Otherwise it opens an online room.

### Deploy on Vercel
1. In Vercel: **Add New → Project →** import this GitHub repo.
2. **Framework Preset:** Other. Leave **Build Command** and **Install Command** empty. `vercel.json` already sets the **Output Directory** to `public`.
3. Deploy, then add your subdomain under **Settings → Domains** (for example `tanks.yourdomain.com`), and add the CNAME record Vercel shows at your DNS provider.

No environment variables are needed. `server.js` is only for local mode, and Vercel ignores it.

**Phones on a different network than the screen.** Online mode works across networks: other Wi-Fi, mobile data, even another city. Phones try to connect straight to the screen, and if a network blocks that, PeerJS's free relay server carries the traffic instead. Expect more lag than on shared Wi-Fi, since every input travels over the internet. The free relay is shared and best-effort, so for guaranteed cross-network play, set up your own TURN server. Local mode always needs everyone on the same Wi-Fi.

Opening the site on a phone always shows the controller (a room-code prompt), never the big-screen game. Add `?screen` to the URL to force the game view, for example on a tablet.

## Playing far from the screen

Anyone can open the game on their own laptop or TV and join the same match:

1. Read the **room code** off the main screen's lobby.
2. The far-away player opens the same site on their own TV or laptop and presses **Join another room as a screen** (or goes straight to `https://tanks.yourdomain.com/?join`), then types the code.
3. Their screen starts watching the match live. Press **Play on this screen** and they get a tank of their own.
4. Their phone can pair to *their* screen by scanning the QR code shown there, or they can play on the keyboard.

Guest screens get a 20 Hz stream of the match and smooth it out locally, so the game looks live rather than like a video call. They see the same arena, the same tanks and the same scoreboard, framed on their own tank.

**Leaving.** Close the tab and your seat is released within a couple of seconds — no ghost tanks. If the connection simply drops, the seat is held a little longer in case the phone is switching cell. When the last person leaves, the session wraps up by itself and the screen returns to the lobby.

## Modes

| Mode | How it works | Length |
|---|---|---|
| **Last Tank Standing** | Free-for-all rounds, one life each. Last tank alive takes the round. | 3 / 5 / 7 / 10 rounds |
| **Team Deathmatch** | Crimson against Azure, endless respawns, first team to the kill target. | 15 / 25 / 40 kills |
| **Domination** | Three capture points. Stand in one to take it, then points tick up while you hold it. | 150 / 250 / 400 points |
| **Capture the Flag** | Drive their flag back to your stand. Yours has to be home for it to count. | 3 / 5 / 7 captures |

The team modes use the three big arenas. Teams are balanced automatically, but you can pick a side on your phone in the lobby.

### Domination: not all points are equal

The three points are spread into a wide triangle, not a line, and **how hard a point is depends on which side you are on**. Each one is ranked by distance from your own base:

| | Capture time (one tank) | Points per second |
|---|---|---|
| The point near your base | ~2.4 s | ×1 |
| The middle point | ~4.5 s | ×1.5 |
| The point in their back yard | ~7.1 s | ×2 |

So your first point falls quickly, the middle one is a fight, and taking theirs is a siege — but it pays double for as long as you can sit on it. Extra tanks in the circle speed a capture up; an enemy in the circle stops it dead. The HUD chip shows the multiplier the holder is earning, and the streamer on the point's pole grows longer the more it pays.

## Guns

Pick yours on the phone in the lobby, or while you wait to respawn. A small 3D preview replays the gun you have selected so you can see its arc before you commit.

| Gun | Range | How it fires | Reload |
|---|---|---|---|
| **Cannon** | Mid | Flat and fast. Tap to fire, hold for repeat fire. The all-rounder. | 0.9 s |
| **Shotgun** | Close | Seven pellets in a cone. Brutal up close, almost harmless past 26 m. | 1.1 s |
| **Sniper** | Long | Hold to charge; it only fires at a **full** charge. Hits hard, turns slowly. | 2.0 s |
| **Artillery** | Lobbed | Hold to charge, let go to lob. Big splash, clears cover. | 1.25 s |

Charged guns **never fire on their own**. You hold, you aim, you let go when you are ready.

## Aiming and shooting

Aiming used to be the hard part. It is now built around showing you what the gun will actually do:

- **A chevron on the ground under your tank** always points where the turret points, so the gun's facing is readable at a glance, even from the far side of the arena.
- **A dotted line of your shot's path** with an **impact ring** at the end, sized to the blast. For lobbed shots it draws the whole arc, over cover and down the other side. It follows the terrain, so a hill in the way shortens it.
- **The turret eases in** as it nears the angle you asked for instead of sweeping straight past it, so small corrections stay small.
- **Assist lock**: tap the lock button with an enemy roughly under your gun and the turret tracks them, leading a moving target. With a lobbed gun the charge solves itself for their range. Tap again to let go.
- **Fire is its own big button**, separate from aiming, so lining a shot up never pulls the trigger. A second finger anywhere on the aim pad also fires, if you prefer the old way.
- Two needles on the aim pad show the **turret heading** and the **hull heading**, so you always know which way you are pointing versus which way you are driving.

## High ground

Every arena has ground you can climb for an advantage, and slopes you cannot. Drive up a ramp and you can shoot down behind cover; take a shot while standing on a slope and the barrel follows the ground, so uphill shots fly higher. Tanks lose grip on steep ground and will not climb a cliff, so the ramps really are the way up.

### Arenas
| Arena | High ground |
|---|---|
| **Frost Quarry** | A central cliff shelf with ramps on both sides |
| **Red Canyon** | A climbable mesa plus raised corner shoulders |
| **Container Yard** | A raised deck over the lanes |
| **Green Atoll** | A grass hill in the middle of the island |
| **Highland Pass** *(big)* | A walled keep on a plateau and a long ridge down each flank |
| **Dune Fortress** *(big)* | Two fortified mesas facing each other over a bald dome |
| **Harbour Works** *(big)* | Gantry decks and quays on several levels |
| **Mix** | A different arena every round |

## Keeping a match interesting

- **Supply drops.** Every ~26 s a crate parachutes into the open. Drive over it to clear a power-up cooldown and patch up. It gives everyone a reason to leave cover.
- **Streaks and multi-kills.** Two kills in four seconds is a Double Kill; the feed calls out runs of three, five, seven and ten, and tells everyone who ended them.
- **Match point.** When a side is one good push from winning, everybody's phone buzzes.
- **The last 30 seconds.** The clock turns red and pulses.
- **Flag carriers are slower.** Grabbing the flag is the easy half.

## Power-ups

Three buttons sit beside the drive stick on the phone. Each starts empty every round and fills over time. Tap it when it is full (it lights up and the phone buzzes).

| Slot | Effect | Recharge |
|---|---|---|
| **Heal** | +50% health, up to full. Won't fire at full health. | 15 s |
| **Shield** | A bubble that blocks all damage for 4 s and softens knockback | 30 s |
| **Attack** (your pick) | **Triple Shot:** next shot fires 3 shells · **Heavy Shell:** next shot has a much bigger blast and more damage · **Rapid Fire:** 6 s of half-time charging and no reload | 20 s |

Keyboard players use Q / E / R (or , . /). CPU tanks use power-ups too, and they go for supply drops.

## Controls

**Phone**
- **Left stick:** drive. The tank turns toward where you point; pull back and it reverses.
- **Aim pad:** turret only. The needles show turret and hull heading.
- **Fire:** the big button. Hold it for charged guns; the ring around it shows charge and reload.
- **Lock:** assist lock on and off.
- Phones vibrate on charge, fire, hits, captures and match point. Each phone shows its live ping.

**Keyboard** (testing, or extra players on the screen)
- WASD to drive, mouse to aim, click or Space to fire, left Shift to lock, Q / E / R for power-ups, 1–4 to pick a gun.
- Or: arrows to drive, `,` / `.` to swing the turret, Enter to fire, right Shift to lock.

**CPU tanks:** add them in the lobby. A phone joining a full lobby replaces a CPU tank.

## When a session ends

The screen shows the full table: rank, kills, deaths, captures or zones, best streak and accuracy. **Every phone shows its own result too** — your rank, your kills and deaths, the team score and the whole board — with a button back to the room-code screen, ready for the next game.

<img src="docs/screenshots/phone-results.jpg" alt="The phone's own end-of-session card" width="300">

## Files

| File | What it does |
|---|---|
| `public/index.html` | Page shell and styles for the big screen (host and guest screens) |
| `public/pad.html` | The phone controller, standalone |
| `public/js/core.js` | Constants shared by screen and phone: guns, modes, teams, power-ups |
| `public/js/world.js` | Renderer, lights, camera, the height field and map building blocks |
| `public/js/maps.js` | The seven arenas, their terrain and their objectives |
| `public/js/fx.js` | Particles, scorch marks, screen shake and all the sound |
| `public/js/tanks.js` | Tank models, driving over terrain, ballistics, aim guide, damage |
| `public/js/ai.js` | CPU tanks |
| `public/js/match.js` | Rounds, teams, respawns, capture points, flags, supply drops |
| `public/js/ui.js` | HUD, lobby, setup dialog and results |
| `public/js/net.js` | Hosting: rooms, phones, guest screens, state sync |
| `public/js/view.js` | The guest-screen side: joining, streaming, interpolation |
| `public/js/main.js` | Input, camera framing and the frame loop |
| `public/vendor/` | Three.js r128, qrcode-generator and PeerJS 1.5.4, stored locally |
| `server.js` | Local mode only: static server and WebSocket relay (Node built-ins only) |
| `vercel.json` | Serves `public/` with clean URLs (`/pad`) |

Everything is plain `<script>` tags in load order. There is no bundler and nothing to install.

## Tweaking

- Gameplay numbers (speed, climb limit, aim assist, respawn) are in `CFG` in `public/js/core.js`. Guns are in `WEAPONS` beside it, modes in `MODES`, supply drops in `DROP`, and the Domination difficulty curve in `ZONE_EFFORT` / `ZONE_WORTH`.
- Arenas are entries in `MAPS` in `public/js/maps.js`. Each has a theme, a `height(x, z, edgeDist)` function built from the `H.plateau` / `H.ramp` / `H.mound` / `H.ridge` primitives, a `build()` that places props, and `zones` for the team modes.
- Tank looks are all in `buildTank()` in `public/js/tanks.js`.
- Local mode: set the port with `PORT=9000 node server.js`, or `HOST_IP=192.168.x.x` if the QR code picks the wrong network adapter.
