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
| <img src="docs/screenshots/phone-controller.jpg" alt="Phone controller: drive stick, repair button and the aim dial" width="260"> | ![End-of-session ranking](docs/screenshots/results.jpg) |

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

**Leaving.** Close the tab and your seat is released within a couple of seconds — no ghost tanks. If the connection simply drops, the seat is held a little longer in case the phone is switching cell. A phone that only sleeps or switches apps keeps its seat and picks the link back up when you return to it. When the last person leaves, the session wraps up by itself and the screen returns to the lobby.

**If a phone will not connect**, tap **Connection details** on its join screen. It reports which transport the phone chose, whether the WebRTC library loaded, what the last error was, and — the useful part — which kinds of ICE candidate the phone's network actually produces. `host` alone means STUN and the relays are both unreachable from that network; `host + srflx` means STUN works but no relay answered; `host + srflx + relay` means the network is fine and the fault is elsewhere. Those three need different fixes, so it is worth the ten seconds.

**If the big screen closes mid-game**, it says so on the way out and every phone drops straight back to the join screen rather than sitting there holding a controller for a game that is gone. Should the screen vanish without warning — a crash, a flat battery — the phones try to reconnect for 25 seconds and then give up the same way.

## Modes

| Mode | How it works | Length |
|---|---|---|
| **Last Tank Standing** | Free-for-all rounds, one life each. Last tank alive takes the round. | 3 / 5 / 7 / 10 rounds |
| **Team Deathmatch** | Crimson against Azure, endless respawns, first team to the kill target. | 15 / 25 / 40 kills |
| **Domination** | Three capture points. Stand in one to take it, then points tick up while you hold it. | 150 / 250 / 400 points |
| **Capture the Flag** | Drive their flag back to your stand. Yours has to be home for it to count. | 3 / 5 / 7 captures |

The team modes use the three big arenas. Teams are balanced automatically, but you can pick a side on your phone in the lobby.

**The mode, the arena and the length are chosen on the main screen only** — press **Start session** there. A phone never sets them; it picks a gun and a side, and it can do that at any time in the lobby, including while the main screen is still deciding.

### Domination: not all points are equal

The three points are spread into a wide triangle, not a line, and **how hard a point is depends on which side you are on**. Each one is ranked by distance from your own base:

| | Capture time (one tank) | Points per second |
|---|---|---|
| The point near your base | ~2.4 s | ×1 |
| The middle point | ~4.5 s | ×1.5 |
| The point in their back yard | ~7.1 s | ×2 |

So your first point falls quickly, the middle one is a fight, and taking theirs is a siege — but it pays double for as long as you can sit on it. Extra tanks in the circle speed a capture up; an enemy in the circle stops it dead.

**The circle is the timer.** Drive in and it starts filling round with your colour, a slice at a time, and the point only flips when the circle is complete — so you can see exactly how much longer you have to stay. Taking one off the enemy is two stages: their claim drains away first, then yours builds. Leave early and what you banked bleeds back out. The HUD chip counts the same thing in per cent, and shows the multiplier the holder is earning once it lands; the streamer on the point's pole grows longer the more it pays.

## Guns

The gun is the only thing you choose. Pick it on the phone in the lobby, or while you wait to respawn; a small 3D preview replays the one you have selected so you can see what it does before you commit.

Three of the four are **stabilised**: the shell leaves the barrel dead level however the hull is sitting, and the **solid line on screen is exactly where it goes** — including the way the cannon and the shotgun sink into the ground at the end of their reach. What separates them is how far that line goes and how hard it lands:

| Gun | Reach | Hit | How it fires | Reload |
|---|---|---|---|---|
| **Cannon** | ~22 m, flat then falls | 25% direct, splash to 3.4 m | Push the dial out and it fires; hold it out to keep firing. The all-rounder. | 0.9 s |
| **Shotgun** | ~12 m, flat then falls | 80% point blank, fading with range, splash to 2.8 m | Seven pellets in a cone. You have to be right on top of them. | 1.5 s |
| **Sniper** | Until something stops it | 60% | One straight line across the whole arena, one heavy hit, slow turret. | 2.0 s |
| **Artillery** | Lobbed, by charge | 50% direct, big splash | Hold the dial out to charge, come back in to lob it. Clears cover. | 1.25 s |

The shotgun is the only one whose damage changes with distance: every pellet lands out to 4 m, and by 12 m each one is worth a quarter of that.

Nothing goes through cover: a shell stops at the first wall, rock or container in its path, whatever the range. Artillery is the answer to that — it is the only gun that arcs over.

The cannon and the shotgun have weight. Each one runs **dead level** for the first stretch of its flight — 5.6 m for the cannon, 3.1 m for the shotgun — and only then starts to sink, gently at first and steeper as it goes, so it is on the dirt exactly as its range runs out. The level run is the point: at close quarters the shell cannot sail over a tank parked in front of you, and nothing you hit inside that distance is affected by the drop at all. Only the sniper flies truly flat, and its round keeps going until something stops it.

Because they land rather than vanish, both now **blast where they hit**. A shell that falls beside a tank still hurts it: the cannon takes 13% off at 2 m from the impact and 7% at 3 m, and every shotgun pellet carries its own small blast. A near miss is no longer a complete miss.

Artillery **never fires on its own**, however long you hold it. You decide when to let go. With the trigger up it shows no impact ring at all — only a short stub out of the barrel for the heading. The marker appears the moment you start charging and walks outward as the charge builds, so you let go when the ring is sitting on them.

## Aiming and shooting

Aiming used to be the hard part. It is now built around showing you what the gun will actually do:

- **A chevron on the ground under your tank** always points where the turret points, so the gun's facing is readable at a glance, even from the far side of the arena.
- **One solid line** from the muzzle to wherever the shell stops. No dots to count and no ring to read: the line ends where the shot ends, whether that is a wall, a hillside, a tank or the dirt at the end of the gun's range. It is the shell's own path, so for the cannon and the shotgun it runs straight and then bends down with them. Artillery keeps the dotted arc and the impact ring instead, because a lobbed shell comes down somewhere you cannot see along — and the arc is the shell's real path, worked out the same way the shell flies, so the ring is where it lands and not a metre short of it.
- **The dial is the turret.** Point it and the gun is already there — no sweep to wait out. Past the dead zone, the direction you are pushing is the direction the gun faces.
- **The turret keeps its own heading.** Turning the hull swings the body around underneath the gun rather than dragging it along, so driving never costs you the angle you had lined up. Bots and the assist lock still sweep at the gun's slew rate — that is what makes a bot beatable.
- **Assist lock**: tap the lock button with an enemy roughly under your gun and the turret tracks them, leading a moving target. With a lobbed gun the charge solves itself for their range. Tap again to let go.
- **The trigger is the aim dial itself.** Inside the dashed circle it only aims; push the knob past that circle and the gun fires. Artillery charges while you hold it out and lets go when you slide back in. One thumb, no reaching for a button.
- The aim knob is a **ring, not a disc**, so the needles stay readable under your thumb: a bright one for where the turret has actually got to, a faint one for the hull, and a white dot for where you are asking the gun to go. Watching the gap close is the aim. The ring around the dial fills as you charge and refills as you reload.

## The camera

One shot holds the whole round. The view frames **everyone still alive** — your friends, the bots, the players on another screen — and pulls back as far as it needs to so nobody fights off the edge of the picture. When the round collapses into one corner it comes right back in, close enough to see who is shouting at whom. Part of each aim line is kept in frame too, so you can see what you are about to shoot at as well as who you are about to shoot.

## High ground

Every arena has ground you can climb for an advantage, and cliffs you cannot. Ramps are wide and gentle, with the ground falling away beside them at a gradient a tank can still drive, so drifting wide on the way up is a slide back down rather than an invisible wall; the climb also finishes just short of the top and runs level into the plateau, so there is no lip at the summit to catch on. The floor between the landmarks is flat on purpose — bumps only ever cost you a shot you thought you had.

The three direct guns are stabilised, so standing on a slope does not tilt your shot — the shell always leaves the barrel level, and where it goes from there is the gun's own weight, not the hill's. Artillery is not stabilised: its barrel picks up the ground, which is what makes lobbing downhill feel good.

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

- **Supply drops.** Every ~20 s a crate parachutes into the open, painted with what is inside so you can decide from across the map whether the detour is worth it. It is the only way to get a shield or an attack power-up.
- **Streaks and multi-kills.** Two kills in four seconds is a Double Kill; the feed calls out runs of three, five, seven and ten, and tells everyone who ended them.
- **Match point.** When a side is one good push from winning, everybody's phone buzzes.
- **The last 30 seconds.** The clock turns red and pulses.
- **Flag carriers are slower.** Grabbing the flag is the easy half.

## Power-ups

**One button on the controller: Repair.** It fills over time, lights up and buzzes when it is ready, and gives you +50% health. Keyboard players press Q (or `/`).

Everything else **falls out of the sky**. Nobody picks a loadout; you choose a gun and then grab whatever the next crate turns out to be.

| Crate | Colour | Effect |
|---|---|---|
| **Shield** | cyan | A bubble that blocks all damage and softens knockback, up the moment you grab it. No clock on it: it holds until something lands, a direct hit or a blast at the rim alike, and that one hit is what takes it. Breaking it leaves a moment's grace, so a single shotgun volley costs you the shield rather than the shield and the tank behind it. A teammate's blast does not waste it |
| **Triple Shot** | orange | Your next shot fires 3 shells |
| **Heavy Shell** | red | Your next shot has a much bigger blast and more damage |
| **Rapid Fire** | yellow | 6 s of half-time charging and no reload |

The phone shows what you are holding next to the Repair button. CPU tanks go for crates too, and more eagerly when they are hurt.

## Controls

**Phone**
- **Left stick:** drive. The tank turns toward where you point; pull back and it reverses. Tanks move at a deliberate pace — they are tanks, and positioning is meant to be a decision you commit to rather than one you can undo at a thumb-flick.
- **Right dial:** aim and fire. There is a dead zone in the middle; past it, the gun points wherever you are pushing, straight away. Push past the dashed circle to shoot, hold it out there to keep firing, or to charge artillery.
- **Repair:** the one power-up button.
- **Lock:** assist lock on and off.
- **Gun and side** in the lobby overlay. Nothing else: the session's mode, arena and length belong to the main screen.
- Phones vibrate on charge, fire, hits, pickups, captures and match point. Each phone shows its live ping.

**Keyboard** (testing, or extra players on the screen)
- WASD to drive, mouse to aim, click or Space to fire, left Shift to lock, Q to repair, 1–4 to pick a gun.
- Or: arrows to drive, `,` / `.` to swing the turret, Enter to fire, right Shift to lock, `/` to repair.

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

- Gameplay numbers (speed, climb limit, ramp gradient, aim assist, respawn) are in `CFG` in `public/js/core.js`. Guns are in `WEAPONS` beside it — a direct gun is `flat: true` and `tilt: 0`, its reach is `v` x `life`, and `dmg` is what a direct hit takes off. `hang` and `drop` are the flat-then-fall shape: it carries no weight for the first `hang` of its life, then enough to have sunk `drop` metres as its range runs out. `splash` is the blast radius, though anything within 1.95 m counts as a direct hit. Modes are in `MODES`, crate contents in `PICKUPS`, drop timing in `DROP`, and the Domination difficulty curve in `ZONE_EFFORT` / `ZONE_WORTH`.
- Arenas are entries in `MAPS` in `public/js/maps.js`. Each has a theme, a `height(x, z, edgeDist)` function built from the `H.plateau` / `H.ramp` / `H.mound` / `H.ridge` primitives, a `build()` that places props, and `zones` for the team modes.
- Tank looks are all in `buildTank()` in `public/js/tanks.js`.
- Local mode: set the port with `PORT=9000 node server.js`, or `HOST_IP=192.168.x.x` if the QR code picks the wrong network adapter.
