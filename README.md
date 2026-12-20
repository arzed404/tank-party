# Tank Party

**▶ Play online: [tanky.rashidzia.dev](https://tanky.rashidzia.dev)**. Open it on a laptop or TV, then scan the QR code with your phones to join. No install needed.

A local multiplayer tank battle for a TV or laptop screen. Up to 6 players join by scanning a QR code, and their phones become the controllers. Mechanics follow the TanksUnreal / Unity Tanks! tutorial design: charged shots, splash damage with knockback, last tank standing wins the round, and a shared camera that frames everyone. The art and arenas are original.

![Six tanks fighting in Red Canyon](docs/screenshots/gameplay.jpg)

| Lobby: scan to join | Pick the battlefield |
|---|---|
| ![Lobby with QR code and room code](docs/screenshots/lobby.jpg) | ![Session setup: players, map and rounds](docs/screenshots/setup.jpg) |

| Phone controller | Session ranking |
|---|---|
| ![Phone controller with drive stick, power-ups and aim stick](docs/screenshots/phone-controller.jpg) | ![End-of-session ranking by kills](docs/screenshots/results.jpg) |

| Frost Quarry | Container Yard | Green Atoll |
|---|---|---|
| ![Frost Quarry](docs/screenshots/map-quarry.jpg) | ![Container Yard](docs/screenshots/map-yard.jpg) | ![Green Atoll](docs/screenshots/map-atoll.jpg) |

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

## Playing
1. Open the game on the big screen. Players scan the QR code, type a name and tap **Join**. Their tanks drop in so they can practice.
2. Press **Start session** (on the screen or on the first phone that joined). Pick a **map** and the number of **rounds**. Nothing is preselected, so you always choose.
3. At the end, the ranking sorts by **kills**, then fewest deaths, then rounds won. Each phone shows its own rank.

### Maps
- **Frost Quarry:** snowy pit with boulders for cover.
- **Red Canyon:** sandstone walls and long sightlines.
- **Container Yard:** tight lanes between shipping containers.
- **Green Atoll:** a round island where trees stop lobbed shells.
- **Mix:** a different map every round.

### Power-ups
Three buttons sit between the sticks on the phone. Each one starts empty every round and fills up over time. Tap it when it's full (it lights up and the phone buzzes).

| Slot | Effect | Recharge |
|---|---|---|
| **Heal** | +50% health, up to full (10% → 60%). Won't fire at full health. | 15 s |
| **Shield** | A bubble that blocks all damage for 4 s and softens knockback | 30 s |
| **Attack** (your pick) | **Triple Shot:** next shot fires 3 shells · **Heavy Shell:** next shot has a much bigger blast and more damage · **Rapid Fire:** 6 s of half-time charging and no reload | 20 s |

Pick your attack power-up on the phone in the lobby, or while you wait to respawn. A small 3D scene above the three choices replays the one you have selected on a loop — your tank firing at a practice target — so you can see what each one does before you commit. Tap another choice and the preview switches to it. The phone fetches `three.js` the first time that picker opens.

Keyboard players use Q / E / R (or , . /). CPU tanks use power-ups too. Recharge times are in `AB` near the top of `public/index.html`.

### Controls
- **Left stick (drive):** the tank turns toward where you point; pull back and it reverses.
- **Right stick (aim and fire):** the turret turns toward where you point. Inside the dashed ring it only aims. Push **past the ring** to start charging (the ring turns red and fills). Let go or slide back inside to fire; a longer charge shoots farther, and a full charge fires on its own.
- Phones vibrate on charge, fire and hits (Android). Each phone shows its live ping.
- **Keyboard (testing or extra players):** WASD + Space, or the arrow keys + Enter.
- **CPU tanks:** add them in the lobby. A phone joining a full lobby replaces a CPU tank.

## Files
| File | What it does |
|---|---|
| `public/index.html` | The big-screen game (Three.js) |
| `public/pad.html` | The phone controller |
| `public/vendor/` | Three.js r128, qrcode-generator and PeerJS 1.5.4, stored locally |
| `server.js` | Local mode only: static server and WebSocket relay (Node built-ins only) |
| `vercel.json` | Serves `public/` with clean URLs (`/pad`) |

## Tweaking
- Gameplay numbers (speed, charge time, damage, knockback) are in `CFG`. A clean hit does about 32% (`maxDmg` × `directHit`), so it takes 4 to destroy a tank near the top of `public/index.html`.
- Maps are entries in `MAPS` in `public/index.html`. Each one has a theme, a height function and a `build()` that places obstacles.
- Tank looks are all in `buildTank()`.
- Local mode: set the port with `PORT=9000 node server.js`, or `HOST_IP=192.168.x.x` if the QR code picks the wrong network adapter.
