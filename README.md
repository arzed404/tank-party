# Tank Party

**▶ Play online: [tanky.rashidzia.dev](https://tanky.rashidzia.dev)**. Nothing to install.

A multiplayer tank battle for up to **8 players**, in the same room or far apart. There are two ways to play it:

- **Everybody behind their own tank.** Open it on a phone, press **Host a game**, and your friends join on theirs. Everybody sees the battle from right behind their own tank. No big screen needed. [More about it](#on-phones-alone)

  **A laptop or PC can play the same way**, with a mouse to aim and the keys to drive, alone against CPU tanks or together with people on phones. [How that works](#on-a-computer-with-mouse-and-keys)
- **On a big screen.** Open it on a laptop or TV and scan the QR code: the phones become the controllers and the whole arena is on the screen. (Anyone who would rather have the battle on their own phone picks that instead.) Friends who are not in the room can open the same game on **their own screen**.

[Nine games](#modes), from the last tank standing to football on ice, two to four teams, four guns, [ten big arenas](#arenas) full of roofless houses, bridges and sniper nooks, and [voice chat](#voice-chat) for whoever wants it. No build step, no install, no accounts — plain HTML, CSS and JavaScript with Three.js.

| On a phone of its own | On a big screen, with phones as controllers |
|---|---|
| ![A phone hosting and playing: the camera behind a red tank, a stick on the left, Fire and Repair on the right, a small map in the corner](docs/screenshots/play-drive.jpg) | ![Four teams in Domination on Highland Pass, with an air strike coming in](docs/screenshots/gameplay.jpg) |

## On phones alone

| The lobby on the phone that hosts | Artillery: drag the circle, let go to fire |
|---|---|
| ![Lobby on a phone: QR code, room code, the players, the arena and Start](docs/screenshots/play-lobby.jpg) | ![The camera high up behind the tank, with a red circle on an enemy 26 m away](docs/screenshots/play-lob.jpg) |

| Down the sniper's scope | Calling an air strike |
|---|---|
| ![A round scope with an enemy tank in the crosshair, a stick on the left and Fire on the right](docs/screenshots/play-scope.jpg) | ![A map with every tank on it, the mark, and a Drop button](docs/screenshots/play-strike.jpg) |

1. Open the site on a phone, type your name and press **Host a game**. That phone runs the match and plays in it.
2. The others **scan the QR code** on its screen, open the link you send them with **Invite**, or open the site, press **Join a game** and type the room code. They can be on the same Wi-Fi, on another one or on mobile data.
3. Fill up with CPU tanks if you like. Tap the picture of the arena to choose the mode, the arena, the length and the number of teams, then press **Start**. **Drive around** is for trying the controls while people are still joining.

**Whoever hosts has to stay in the game**, because the match runs on their phone. If it switches to another app, the others are told and the match waits until it is back. If the host closes the game it ends for everybody. The screen is kept awake while you play. It is the same for a computer that hosts: keep the game's tab in front.

### Two thumbs

| | |
|---|---|
| **Left thumb** | Drives. The stick comes up wherever your thumb lands on the left. Push it the way you want to go on the screen, and the tank goes there at once: it does not have to turn round first. |
| **Right thumb** | Looks and aims. Drag anywhere on the right: the camera turns, and the gun points where you look. Slow drags are for lining up, quick ones for turning round. |
| **Fire** | Tap it, or hold it to keep firing. You can drag on the button too, so the same thumb goes on aiming. The ring around it is the reload. |
| **Repair** | Beside Fire, with the seconds until it is ready. +50% health. |

The other buttons are only there when they are of use:

- **Cannon.** The crosshair button brings the camera to the right of the barrel, close up, with a red line to where the shell will land. It reaches 31 m that way instead of 24. You go on driving, a little slower, and can keep Fire held down all the while. Tap it again to step back.
- **Artillery.** Hold Fire and the camera rises, with a circle on the ground: on the enemy straight ahead if one is in sight. Drag to move it round, out and in. Let go to fire, or let go on the **✕** to keep the shell. Let go while the gun still loads and the shot waits: it goes to that very spot the moment the shell is in.
- **Sniper.** The scope button puts your eye to the scope. The left thumb goes on driving, at a bit over half the speed, and dragging on the right aims. **Pinch** with two fingers next to each other to zoom, up to 6×. The crosshair turns red on an enemy, and Fire is where it always is.
- **Air strike.** The jet button turns up when you have picked one up. It opens a map with every enemy on it, live. Tap or drag to place the mark, which says how many tanks are inside, then press **Drop**, or **Not now** to keep it. With the phone on its side, the left thumb goes on driving meanwhile.

You see what your tank could see. An enemy has a name and a dot on the small map only while they are in plain sight, or just after they have fired nearby. When you are hit, a red arc shows where it came from.

The menu, at the top right, has the aim speed, the sound, the invitation for one more player, and the way out. It plays best with the phone on its side, and works upright too. On an iPhone, **Share → Add to Home Screen** gives it the whole screen.

### On a computer, with mouse and keys

The same game as on a phone, the camera right behind your tank, with the mouse in place of the right thumb.

| On a laptop | Right click: the sniper's scope |
|---|---|
| ![A laptop playing from behind a red tank: the sight on a blue one, and along the bottom the four guns, Air strike and Repair with their keys](docs/screenshots/play-desk.jpg) | ![An enemy tank in the crosshair, 21 m away, with the wheel for the zoom and the right button to close it](docs/screenshots/play-desk-scope.jpg) |

- **To host or to play alone:** open the site on the computer and press **Behind your own tank**, at the top of the lobby, then **Host a game**. Phones and other computers join it with the QR code, the link or the room code.
- **To join a phone's game**, or another computer's: open its link. Or press **Join a game** on that same page and type the code. You are in a game together, each with their own picture.
- **To join a game on a big screen:** open its link and choose **Behind your own tank**. **From above** gives you the whole arena on your own screen instead.

| | |
|---|---|
| **Mouse** | Looks and aims: the gun points at the middle of the picture. The first click takes the pointer in, `Esc` gives it back. |
| **Click** or `Space` | Fires. Hold it to keep firing. |
| **Right click** | **Aims down the gun.** Click to open it and click again to close it, or hold it down and it closes when you let go. With the **cannon** the camera comes to the right of the barrel, with a red line to where the shell will land, and it reaches 31 m instead of 24. With the **sniper** it is the scope, and the **wheel** zooms, up to 6×. The keys go on driving in both, at 80% and 60% of the speed. |
| `W` `A` `S` `D` | Drive: forward, left, back and right as you look, two together for in between. The tank goes that way the moment you press, without turning round first. |
| `1` `2` `3` `4` | Pick a gun: before a round and while you are out it is yours at once, in the middle of a fight it is the one you come back with. |
| `Q` | Repair |
| `E` | The map for an **air strike**, once you have picked one up. The mouse moves the circle, a click drops it, `E` again keeps it for later. `W` `A` `S` `D` go on driving. |
| `V` | Mutes or unmutes you, once [voice chat](#voice-chat) is on |
| `Esc` | Closes whatever is open, or opens the menu: mouse speed, voice chat, sound, [graphics card](#if-the-graphics-card-stops), invitation, the way out |

- **Artillery:** hold the button, move the circle with the mouse, and let go to fire. The wheel moves it further out or closer. A right click keeps the shell. Let go while the gun still loads and the shot waits for the shell.
- **Without a mouse** the arrow keys look about too: quick taps for a little, held down for more. That helps on a touchpad, because many laptops switch it off for as long as a key is held.
- `Space` or `Enter` is also **Start** and **Spawn**, `A` and `D` pick your side before a team match.
- The keys are shown on the screen next to what they do, with the letters of your own keyboard. **Full screen** is in the lobby and in the menu.
- On a laptop with a touch screen you can also play with two thumbs: touch the battlefield and the buttons for them come up. Press `W` and the keys are back.

### Phones, computers and big screens together

- **A phone finds out by itself whose game it is joining.** If the game is on a big screen, it asks how you want to play before you are in: **As the controller**, with your eyes on the big screen, or **On this phone**, with a picture of its own. If a phone or a computer hosts it from behind its tank there is nothing to choose, and you go straight in.
- **A computer** that opens a link to a phone's game goes straight in too, with mouse and keys. For a game on a big screen it asks: **Behind your own tank** or **From above**.
- To put a **phone's** game up on a laptop or TV, open the site there, press **Join somebody else's game** and type the code. **From above** plays it there, **Only watch** just shows it.

## On a big screen

| Lobby: scan to join | Pick the battlefield |
|---|---|
| ![Lobby with QR code and room code](docs/screenshots/lobby.jpg) | ![Session setup: mode, number of teams, map and length](docs/screenshots/setup.jpg) |

| After scanning: how do you want to play? | Pick a side and a gun |
|---|---|
| ![Phone: this game is on a big screen, with the choice between As the controller and On this phone](docs/screenshots/phone-ask.jpg) | ![Phone: pick a side, pick a gun and press Start](docs/screenshots/phone-ready.jpg) |

| In the fight, with a sniper | Down the sniper's scope |
|---|---|
| ![Phone: the drive stick, a column with Repair, Call, the sniper's Scope and Lock, and the aim dial](docs/screenshots/phone-controller.jpg) | ![Phone: an enemy tank in the crosshair, zoomed in, with the turning stick on the left and Fire on the right](docs/screenshots/phone-scope.jpg) |

| Placing an air strike | The table at the end |
|---|---|
| ![Phone: a live map with every enemy on it, the mark, and the Drop button](docs/screenshots/phone-strike.jpg) | ![End-of-session ranking](docs/screenshots/results.jpg) |

## Online or local

| | **Online (Vercel)** | **Local (your PC)** |
|---|---|---|
| Start | Open your site, e.g. `https://tanks.yourdomain.com` | Double-click `start.bat` (or `node server.js`) |
| Phones join | Scan the QR code, or type the room code | Scan the QR code (same Wi-Fi) |
| Behind your own tank | Open the site on a phone, or press **Behind your own tank** on a computer | The same on the PC. On a phone, open the PC's address with `/play` after it. One game at a time |
| [Voice chat](#voice-chat) | Yes | No |
| How phones connect | Directly to the screen or phone that hosts (WebRTC) where the network allows it, otherwise through a relay on your own site | Through the small server on your PC |
| Internet needed | Yes | No |

The game picks the mode by itself. If the page can reach `server.js`, it uses local mode. Otherwise it opens an online room.

### Deploy on Vercel
1. In Vercel: **Add New → Project →** import this GitHub repo.
2. **Framework Preset:** Other. Leave **Build Command** and **Install Command** empty. `vercel.json` already sets the **Output Directory** to `public`.
3. Deploy, then add your subdomain under **Settings → Domains** (for example `tanks.yourdomain.com`), and add the CNAME record Vercel shows at your DNS provider.

No environment variables are needed. `server.js` is only for local mode, and Vercel ignores it.

### How a phone gets through

A phone and the screen or phone that hosts first try to talk **directly** (WebRTC, introduced to each other by the free PeerJS service). That is the fastest, but many Wi-Fi routers keep the devices on them apart, and phone browsers have become strict about reaching other devices nearby. So if a direct link has not opened after about three seconds, the phone goes **through the website instead**: `api/relay.js` is a small WebSocket relay that runs on Vercel next to the game. It works on any network that can open the page at all: the same Wi-Fi, another Wi-Fi, mobile data, another city. A phone that needed it once goes straight there the next time, and if a direct link still turns up late it switches over by itself.

- **Nothing to set up.** `vercel.json` already switches it on. It needs Fluid compute, which is the default for Vercel projects.
- **Where it runs.** `"regions"` in `vercel.json` says which data centre the relay is in: `bom1`, Mumbai. Everything a phone does travels there and back, so set it to [the one nearest to where you play](https://vercel.com/docs/regions). If a region is not available to your project the deployment fails and the site stays as it was; pick the next nearest.
- **What it uses.** Vercel's free plan has a monthly allowance for functions. The host only stays connected to the relay around the time people join and while somebody is actually playing through it. A phone playing on its own picture takes about 6 KB a second through it, a controller under half a KB. The 10 GB of traffic in the free plan come to roughly 45 hours a month of eight phones all going through the relay, and to far more with a big screen and controllers. Phones that reach the host directly cost nothing, unless they use [voice chat](#voice-chat): whoever has it on stays connected to the relay as long as there is somebody to talk to, and takes about 3 KB a second through it while talking, and as much for each person who hears it.
- **Long games.** Vercel ends every connection after five minutes (`maxDuration`). Both ends open the next one before that, and nobody notices.

Local mode always needs everyone on the same Wi-Fi, and never uses the relay.

Opening the site on a phone gives you the version with the camera behind the tank (`/play`). At a computer, one with a touch screen included, you get the big screen's page, and **Behind your own tank** there leads to `/play` as well, with keys and a mouse. A big screen's QR code opens the controller page (`/pad`) on a phone; a computer is no controller, so there the same link leads to `/play`. It makes no difference which of them a player starts from: the QR code, a link and a typed code all lead to the same question for a game on a big screen, and straight into a game without one. Add `?screen` to the URL to force the big-screen view, for example on a tablet.

## Playing far from the screen

Anyone can open the game on their own laptop or TV and join the same match:

1. Read the **room code** off the main screen's lobby.
2. The far-away player opens the same site on their own TV or laptop and presses **Join somebody else's game** (or goes straight to `https://tanks.yourdomain.com/?join`), then types the code.
3. They choose how: **Behind your own tank** with mouse and keys, **From above** with the whole arena on their screen and a tank of their own, or **Only watch**. Whoever watches can still press **Play on this screen** later.
4. Their phone can pair to *their* screen by scanning the QR code shown there, or they can play on the keyboard.

Guest screens get a 20 Hz stream of the match and smooth it out locally, so the game looks live rather than like a video call. They see the same arena, the same tanks, the same score and clock, and the same table at the end.

**Leaving.** Close the tab and your seat is released within a few seconds — no ghost tanks. On a phone that plays on its own picture, **Leave** in the menu frees it at once, and reloading the page gets you your own tank back. If the connection simply drops, the seat is held a little longer in case the phone is switching cell. A phone that only sleeps or switches apps keeps its seat and picks the link back up when you return to it. When the last person leaves, the session wraps up by itself and the screen returns to the lobby.

**Removing somebody.** Before a session starts, the **✕** next to a name on the main screen, or on the phone that hosts, takes that player out, whether it is a phone, a keyboard or a CPU tank. On a big screen it is in the lobby's list and again in the dialog where you choose the mode. A removed phone goes back to the page where you type the room code and does not come back by itself, but the player can join again from there. A guest screen goes back to watching.

**Everyone needs the same version of the game.** A phone or a second screen whose page was opened before the last update is not let in. It says so, and offers a button that opens the current version in a fresh page with the player's name kept. If it is the big screen that is behind, it says that instead: reload the big screen and join again.

**If a phone will not connect**, tap **Connection details**, on its join screen or on the panel that comes up when it has been trying for a while. It says which way in the phone is using, what the direct link and the relay are each doing, what the last error was, and which kinds of address the phone's network gives it. A screenshot of that is usually enough to tell what is wrong.

**If the big screen closes mid-game**, or the phone that hosts, it says so on the way out and every phone drops straight back to the join screen rather than sitting there holding a controller for a game that is gone. Should the screen vanish without warning — a crash, a flat battery — the phones try to reconnect for 25 seconds and then give up the same way.

## Voice chat

| Ben is talking | Everything about it |
|---|---|
| ![A battle on a phone: a green mark beside Ben's name over his tank and at the top, next to the microphone](docs/screenshots/voice-talk.jpg) | ![The voice chat panel: Mute, Turn off, Everyone, My team, and who is in](docs/screenshots/voice-panel.jpg) |

**It is off until you turn it on**, every time you open the game. Until then the microphone is not used, and you neither hear nor are heard.

- **The microphone button** turns it on, and your browser asks whether the page may use the microphone. Press it again to **mute** yourself: you still hear the others. It is at the top right on a phone and on a controller, and beside **Players** and in the top right corner on a big screen. At a keyboard, `V` does the same once voice chat is on.
- **The pill beside it** says how many are in, or who is talking. It opens the panel, where you can **just listen**, talk to **My team** only in a team game, silence one person for yourself, or turn it off.
- Whoever is talking has a mark beside the name over their tank, and the game gets quieter while they do.
- **People in the same room are not played to each other.** Everybody looking at one big screen counts as one room. If that screen has voice chat on, it plays the others to the whole room and the controllers stay silent. If you hold a controller but are somewhere else, on a video call for instance, tick **I am not in the same room as this game's screen**.
- **Phones side by side find that out by themselves**, once both of you have your microphone on and have said a few words. Both phones hear the same voices at the same moment, so they stop playing you to each other and say so. Otherwise your words would go round and round between them. If one of you walks out of the room, it is noticed after a few sentences. To hear each other all the same, with headphones on for instance, tap the loudspeaker beside the name in the panel.
- **Headphones are best.** Without them the game listens for its own loudspeaker and does not send that back. Loud ones can still cut you off when two of you talk at once.

**How it stays smooth.** Speech travels in pieces of 40 ms, and each of them takes two ways at once: down the line the game has, to the screen or phone that hosts and from there to the others, and straight to them through the relay on your site. Whichever comes first is played, so a busy phone or a hiccup on one of the ways is seldom heard. A piece that gets lost on both is made up from those around it. Every phone measures how evenly the others arrive and keeps only as much in hand as that takes, about a tenth of a second on a good line. When it needs more or less, it stretches or shortens the vowels a little instead of stopping. On a good line it takes 0.15 to 0.2 seconds from one mouth to the other ear.

Nothing is recorded.

**If somebody still sounds choppy**, tap **Details** at the bottom of the panel on the phone that hears it. It says how unevenly that voice arrives (`behind`, `ran dry`, `made up`), whether the phone itself could not keep up (`stood still`), and whether its loudspeaker comes back into its microphone (`echo`). A screenshot of that is usually enough to tell what is wrong.

It needs a page opened over `https`, so it works on the website but not in local mode. An iPhone needs iOS 15 or later.

## Modes

| Mode | How it works | Length |
|---|---|---|
| **Last Tank Standing** | Free-for-all rounds, one life each. Last tank alive takes the round. | 3 / 5 / 7 / 10 rounds |
| **Team Deathmatch** | Two to four teams, endless respawns, first team to the kill target. | 15 / 25 / 40 kills |
| **Domination** | Two to four teams and four to six capture points, depending on the arena. Stand in one to take it, then points tick up while you hold it. | 150 / 250 / 400 points |
| **Capture the Flag** | Two to four teams, a flag each. Drive an enemy flag back to your stand. Yours has to be home for it to count. | 3 / 5 / 7 captures |
| [**Tank Football**](#tank-football) | Two teams, a rink of ice and one giant ball. Push it or shoot it into their goal. Nobody is destroyed. | 3 / 5 / 7 goals |
| [**Gold Rush**](#gold-rush) | Everyone for themselves. Coins lie all over the arena, and whoever is destroyed drops theirs. Most coins when the time is up wins. | 2 / 3 / 5 minutes |
| [**Ticking Bomb**](#ticking-bomb) | Somebody has a bomb and has to ram somebody else to get rid of it. Shots only slow you down. Last one left takes the round. | 3 / 5 / 7 / 10 rounds |
| [**Infection**](#infection) | One of you turns into a zombie, and whoever it touches joins it. Last one left takes the round. | 3 / 5 / 7 / 10 rounds |
| [**Knock-Off**](#knock-off) | A crumbling platform over lava. Shots only shove. Fall in and you are out. | 3 / 5 / 7 / 10 rounds |

All nine work on every kind of screen, with controllers, and with CPU tanks to fill up. In the last five, two players and a few CPU tanks are plenty.

### Tank Football

![Tank Football: a giant orange ball bouncing in front of the blue goal on the ice, three blue tanks and a red one below it, full stands behind](docs/screenshots/mode-ball.jpg)

The rink is slippery, so a tank glides on long after you let go, and turning round takes a moment. **Drive into the ball to push it, or shoot it.** Shots throw other tanks out of the way and hurt nobody.

- The **shotgun** kicks hardest, from right behind the ball. The **cannon** is quick, and good for passing. The **sniper** takes free kicks from the other end. The **artillery** drops one behind the ball and lifts it over everybody.
- The ball comes back off the boards, so a pass round the corner works.
- First side to the number of goals wins, or whoever leads when the time is up. If it is level then, the next goal wins.
- It is always two sides, and it has an arena of its own, the Ice Stadium. There is no Repair button here, because there is nothing to repair.

### Gold Rush

![Gold Rush on the market square of the Old Town: big gold coins lying about, a crown over the tank that has the most](docs/screenshots/mode-gold.jpg)

Drive over a coin to pick it up. Every now and then a **big one worth five** comes down, and everybody is told where. **Whoever is destroyed spills every coin they had**, and anybody can pick them up, so hunting pays as well as collecting.

Whoever has the most wears a crown, and everybody can see where they are. Being ahead early is dangerous. You are back three seconds after being destroyed, with nothing in your pockets. If two of you have the same when the time is up, the next coin decides.

### Ticking Bomb

![Ticking Bomb: a red tank with the bomb on its roof and 19 seconds left above it, two others keeping away between the market stalls](docs/screenshots/mode-bomb.jpg)

A few seconds into the round somebody gets a bomb with **16 to 20 seconds** on it, shown above their tank for everybody to see. **Ram somebody to pass it on.** They cannot give it straight back. Whoever has it when it goes off is out, and the next bomb is dealt, until one tank is left. With six or more tanks there are two bombs.

- Whoever carries it is faster than everybody else, so running in a straight line does not save you. Corners do.
- **Shots do no harm. They slow the other one down for a moment**, and the more of a hit it was the longer. Shoot whoever is chasing you, or whoever you are chasing.
- A shield refuses the bomb, once.

### Infection

![Infection at Frost Quarry: three green zombie tanks with open jaws closing in on a blue one beside a campfire](docs/screenshots/mode-zombie.jpg)

A few seconds in, one tank turns green (two with seven or more). A zombie has no gun, but it is faster, and its fire button is a **leap**. **One touch and you are one of them** a moment later. The last one left wins the round, and so does everybody who holds out until the time is up.

Guns work against them: a zombie that is destroyed is gone for three seconds and comes back further away. A shield throws one off, once.

### Knock-Off

![Knock-Off: tanks on a floor of carved slabs over a lake of lava, one of them already flying off the edge](docs/screenshots/mode-edge.jpg)

You cannot drive over the edge by yourself. Somebody has to **shove you: with a shot, or by ramming you**. Every hit costs you some footing, and the less you have left the further you fly, so Repair is worth waiting for.

The floor does not last. From the outside in, slabs start to shake and glow, and three seconds later they are gone. After about a minute and a half there is nothing left to stand on. The countdown at the top says when the next ones go. It has an arena of its own, the Brink.

### Teams, and picking your side

Whoever hosts chooses how many teams there are: **2, 3 or 4** (Crimson, Azure, Jade and Amber). There have to be at least as many tanks as teams, so add CPU tanks if you are short.

**Everybody picks their own side, once, before the match.** When the match is ready to go, each phone shows the sides next to the guns. You can switch until it starts, even after pressing Start. The number on each button is how many tanks that side has, and CPU tanks fill up whichever sides are short. If everybody has ended up on one side, the match waits and says so.

Once it has started, the sides are settled: being destroyed offers you another gun, not another team. Somebody who joins late goes to the side with the fewest tanks, and somebody who drops out and comes back returns to the side they were on.

### Every round waits for everyone

Before each round, each phone shows the four guns and a **Start** button, and the round begins once every player has pressed it. That goes for the winner, the runner-up and whoever went out first alike. CPU tanks need no press, a keyboard player presses fire, a guest screen has its own Start button, and the main screen has **Start now** for when somebody has wandered off. The team modes, where you respawn, ask once at the start of the match.

**Every arena can be played in every mode**, except that Tank Football and Knock-Off have an arena of their own. Each has its own camps, flags and capture points for two, three and four teams, [laid out so that where you go matters](#camps-flags-and-points).

### Destroyed? Change your gun and go again

In the team modes and in Gold Rush a destroyed tank goes back in by itself after **3 seconds**, counting down on the phone's **Spawn** button. Press Spawn to go sooner. Pick a different gun and the clock stops, so you can take your time: you go back in when you press Spawn. Somebody who joins in the middle of a match gets the same screen, with 12 seconds to pick a gun.

You come back at your side's camp or at another of its places nearby, whichever is quietest: away from the enemy, and out of their sight if there is a choice.

In the games with rounds you are out until the next one, and can change your gun while you wait. In Infection you are not out at all: you get up again by yourself, on the other side.

**The mode, the number of teams, the arena and the length are chosen where the game is hosted**: on the main screen, with **Start session**, or on the phone that pressed **Host a game**. Everybody else picks a gun and, before a team match, a side.

### Domination: not all points are equal

The points are spread wide, never in a line, and **how hard a point is depends on which side you are on**. Each one is ranked by how far it is from your own base:

| | Capture time (one tank) | Points per second |
|---|---|---|
| The point near your base | ~2.4 s | ×1 |
| The next one | ~4.5 s | ×1.5 |
| The far ones, in somebody else's back yard | ~7.1 s | ×2 |

So your first point falls quickly, the second is a fight, and taking theirs is a siege — but it pays double for as long as you can sit on it. Extra tanks in the circle speed a capture up; an enemy in the circle stops it dead.

**The circle is the timer.** Drive in and it starts filling round with your colour, a slice at a time, and the point only flips when the circle is complete — so you can see exactly how much longer you have to stay. Taking one off the enemy is two stages: their claim drains away first, then yours builds. Leave early and what you banked bleeds back out. The HUD chip counts the same thing in per cent, and shows the multiplier the holder is earning once it lands; the streamer on the point's pole grows longer the more it pays.

## Guns

The gun is the only thing you choose. Pick it on the phone in the lobby, before each round, or while you are out; a small 3D preview replays the one you have selected so you can see what it does before you commit.

**Reach is paid for in time.** The closer a gun has to get, the faster it destroys a healthy tank once it is there. Within 12 m nothing beats the shotgun, from there to 30 m nothing beats the cannon, further out it is the sniper, and whoever hides behind a wall has artillery to fear.

For three of the four the **solid line on screen is exactly where the shot goes**, including the way the cannon and the shotgun sink into the ground at the end of their reach.

| Gun | Reach | Hit | Reload | A healthy tank is gone in | What it is for |
|---|---|---|---|---|---|
| **Cannon** | 24 m, 31 m aimed | 25% direct, splash to 3.4 m | 0.55 s | 1.7 s | The all-rounder. Goes on firing, forgives a miss, and can be aimed from beside the barrel. |
| **Shotgun** | ~12 m | 80% point blank, fading with range, splash to 2.8 m | 0.45 s | 0.5 s | Seven pellets in a cone, and loaded again at once. The tank is 15% faster and turns its gun quickest, to get right on top of them. |
| **Sniper** | Until something stops it | 60% | 2.4 s | 2.4 s | One heavy hit from anywhere, with a scope that also aims up and down. Miss, and you wait. |
| **Artillery** | Lobbed, 5 to 45 m | 50% direct, big splash to 6 m | 1.5 s | 1.5 s | Over walls. Drag the circle to where you want it and let go; the shell is there in half a second. |

The shotgun is the only one whose damage changes with distance: 80% out to 4 m, 60% at 8 m, about 30% at 12 m. **Nobody is hurt by a shell of their own**, or pushed about by it, so firing with your nose against a wall costs nothing.

Nothing goes through cover: a shell stops at the first wall, rock or container in its path, or at the edge of the arena, and a blast does not reach through a wall either. Artillery is the answer to that — it is the only gun that arcs over.

**Shooting up and down.** The sniper shoots level, until you look through its scope and tilt the barrel. The cannon and the shotgun sort it out themselves: point at an enemy standing higher or lower than you, within their reach, and the barrel lifts or dips to meet them.

**The cannon has a closer look too.** The camera comes to the right shoulder of the barrel and a red line shows where the shell will land, on a small cross that turns red on an enemy. It reaches 31 m instead of 24, sticks a little to whoever it is on, and the tank goes on driving at 80% of its speed. Behind your own tank it is the crosshair button or a right click. On a controller it is **Aim**, the button beside Lock, and the phone becomes the picture: the **left stick goes on driving**, up being the way you look, and **dragging anywhere else aims**, FIRE included. With a controller you are not hidden the way a sniper is: your line stays on the big screen, in red, so they can see it on them and move.

**The sniper's scope, on a controller.** Tap **Scope**, in the same place, and the phone becomes the gun's sight: the battlefield as seen down the barrel, with the shell going exactly where the crosshair is.

- It opens zoomed right out. **Pinch** with two fingers to zoom in, up to 6×, and back out again. The closer the picture, the slower the gun turns, so it is easy to hold on somebody far away.
- The **left stick** turns the turret and tilts the barrel, gently at first and faster the further you push. It goes 32° down and 26° up, so you can shoot off the edge of a deck at a tank right below. The tank itself stands still.
- **FIRE** is on the right. The ring around it fills as the gun reloads.
- **Exit scope**, at the top right, brings the normal controls back with the barrel level again. Being destroyed does too.
- With somebody in the crosshair it shows their name and how far away they are.
- While you are looking through it, your aim line and the arrow under your tank are **gone from every big screen**, so nobody can see the shot coming.

The cannon and the shotgun have weight. Each one runs **straight** for the first stretch of its flight — 5.6 m for the cannon, 7.4 m when it is aimed, 3.1 m for the shotgun — and only then starts to sink, gently at first and steeper as it goes, so it is on the dirt exactly as its range runs out. The straight run is the point: at close quarters the shell cannot sail over a tank parked in front of you. Only the sniper flies truly straight all the way.

Because they land rather than vanish, both **blast where they hit**. A shell that falls beside a tank still hurts it: the cannon takes 13% off at 2 m from the impact and 7% at 3 m, and every shotgun pellet carries its own small blast. A near miss is not a complete miss.

**Artillery is aimed by dragging a circle.** On a controller, put your thumb on the right dial and a circle appears on the ground. The way you drag is the way it goes, and how far you drag is how far away it lands, so you can slide it forward and back anywhere in range. **Letting go fires.** Slide back to the middle before letting go and nothing is fired. While the gun reloads there is a thin outline that fills as the next shell comes up, and you can place it already: let go early and **the shot waits**, goes to that very spot the moment the shell is in, and you can drive on meanwhile. With your thumb off the dial nothing is drawn at all.

## Aiming and shooting

Aiming used to be the hard part. It is now built around showing you what the gun will actually do:

- **A chevron on the ground under your tank** always points where the turret points, so the gun's facing is readable at a glance, even from the far side of the arena.
- **One solid line** from the muzzle to wherever the shell stops. No dots to count and no ring to read: the line ends where the shot ends, whether that is a wall, a rock, a tank, the arena's edge or the dirt at the end of the gun's range. It is the shell's own path, so for the cannon and the shotgun it runs straight and then bends down with them. Artillery shows a dotted arc and a circle instead, because a lobbed shell comes down somewhere you cannot see along — and the arc is the shell's real path, worked out the same way the shell flies, so the circle is where it lands. If a wall is in the way, the circle stops at the wall.
- **The dial is the turret.** Point it and the gun is already there — no sweep to wait out. Past the dead zone, the direction you are pushing is the direction the gun faces.
- **The tank goes where you push, at once.** Nobody waits for the hull: it swings round on the move, by the shorter way, so a tank may well be going backwards or, for a moment, sideways.
- **The turret keeps its own heading.** The hull swings round underneath the gun rather than dragging it along, so driving never costs you the angle you had lined up. Bots and the assist lock still sweep at the gun's slew rate — that is what makes a bot beatable.
- **Assist lock** (cannon, shotgun and sniper): tap the lock button with an enemy roughly under your gun and the turret tracks them, leading a moving target; a locked sniper tilts itself too. Tap again to let go. Artillery has no lock and no magnetism — the shell goes exactly where you put it.
- **The trigger is the aim dial itself.** Inside the dashed circle it only aims; push the knob past that circle and the gun fires. Artillery has no dashed circle: drag to place, let go to fire. One thumb, no reaching for a button.
- The aim knob is a **ring, not a disc**, so the needles stay readable under your thumb: a bright one for where the turret has actually got to, a faint one for the hull, and a white dot for where you are asking the gun to go. Watching the gap close is the aim. The ring around the dial refills as you reload.

## The camera

**On a phone of its own** the camera rides behind your turret. When a wall or a rock gets in between, it moves in or looks over the top, so you do not lose sight of your tank.

**On a big screen** one shot holds the whole round. The view frames **everyone still alive** — your friends, the bots, the players on another screen — and pulls back as far as it needs to so nobody fights off the edge of the picture. When the round collapses into one corner it comes right back in, close enough to see who is shouting at whom. Part of each aim line is kept in frame too, so you can see what you are about to shoot at as well as who you are about to shoot. An artillery circle is always in the picture too, even when every tank is bunched somewhere else.

### If the graphics card stops

A graphics card can stop in the middle of a game: too much to do, too warm, a driver that gives up. The browser then takes it away from the page, and after a second time within two minutes it does not give it back at all. What used to be left was a white screen.

Now the game goes on, from the very next picture. The processor draws it instead, a little coarser and without shadows, and everything else stays as it was: the match, the other players, your controls. When nothing is at stake, after you have been destroyed or between rounds, the card gets another chance, for the next week with less to do. If it stops twice within half an hour, it is left alone for that long. The same goes for a computer that has no graphics card the browser wants to use.

The menu of a computer playing behind its own tank shows what the card is called and whether it has stopped, and turns it off and on.

## Walls, ramps and bridges

Raised ground is reached **by its ramps only**: a tank cannot drive up a wall or a cliff face, however fast it hits it. You can drive off a deck and drop to the ground, but not back up the same way. Water and ravines cannot be driven into, so the bridges are the only way across. Anything lower than a kerb is driven straight over, and the floor between the landmarks is flat.

Broken walls are the sniper's friend. The tall stretches stop everything; the low sills, with their dark coping, stop a tank but not a level shot, so you can peek through the gap.

### Arenas

There are ten, all of them the same size: **140 × 100 m**, which is about 25 seconds from one end to the other at full speed. None is symmetrical, and most of what stands there is a place to hide, to look over or to drive through.

| Old Town | Lost Fair | Ember Crater |
|---|---|---|
| ![Old Town: a market square with a fountain, painted houses without roofs, and a castle behind its moat](docs/screenshots/map-town.jpg) | ![Lost Fair: a big wheel, a roller coaster, a big top and a lake with an island, at dusk](docs/screenshots/map-fair.jpg) | ![Ember Crater: a lake of lava with bridges over it, hot springs, a power station and a dragon's bones](docs/screenshots/map-ember.jpg) |
| A market square, streets of painted houses, a church and its yard, and a tram stuck where it was. A walk runs along the town wall. The castle is across the moat, and only two bridges reach it | A fairground on the evening after everybody went home. A platform under the big wheel, a coaster overhead, a big top, bumper cars, a ghost house, a maze of mirrors behind a clown's mouth, and a lake whose island only two piers reach | The floor of a sleeping volcano. Lava that only bridges cross, an observatory whose dome has come down, a power station that lives on steam, hot springs, terraces of basalt, and a dragon's ribs to drive through |

| Frost Quarry | Red Canyon | Container Yard |
|---|---|---|
| ![Frost Quarry](docs/screenshots/map-quarry.jpg) | ![Red Canyon](docs/screenshots/map-canyon.jpg) | ![Container Yard](docs/screenshots/map-yard.jpg) |
| A frozen mine: huts, a rock bench with a sniper's wall, a stone crusher, and a lake with ice that bears a tank, except where somebody has been fishing | A gorge right across the desert and three ways over it: a slab of rock, a plank bridge and the railway. A mesa and a mine on one side, a ghost town, a clay village and a station on the other | A rail depot round a deep cutting with three bridges: a long warehouse, an engine shed with its turntable, a train that came off the rails, and a terminal full of stacks |

| Green Atoll | Highland Pass | Dune Fortress | Harbour Works |
|---|---|---|---|
| ![Green Atoll](docs/screenshots/map-atoll.jpg) | ![Highland Pass](docs/screenshots/map-highland.jpg) | ![Dune Fortress](docs/screenshots/map-dunes.jpg) | ![Harbour Works](docs/screenshots/map-works.jpg) |
| Three islands round a lagoon and nothing but bridges between them. A broken tower on its islet, a village on stilts, a temple, and a ship that broke in two | A stream winds through the glen with four bridges over it, one of them an old gatehouse. A chapel, standing stones, a crag to shoot from, and sheep everywhere | Two forts across a bay and a shrine on the island between them. A market, an oasis, a temple above it all, and a king they are still digging out | Docks, a pier and seven bridges. A freighter at the quay, a ship in the dry dock, the customs house on its island, a fish market and a lighthouse |

**Mix** plays a different one every round.

Two more belong to one game each. The **Ice Stadium**, for [Tank Football](#tank-football), is a rink in the snow with boards, two huge goals and a full house. The **Brink**, for [Knock-Off](#knock-off), is a floor of loose slabs over a lake of lava.

**In a free-for-all you start somewhere else every round.** The places are drawn afresh each time, far apart, behind cover and out of sight of each other.

### Camps, flags and points

With two teams, three or four, every arena is laid out anew: where the camps are, where each flag stands and which points there are.

- **Your flag does not stand in your camp.** It is a drive of 25 to 60 m away, and two to five times as far from theirs, so somebody has to decide to look after it. There are always several ways to an enemy flag: the short one, over the bridge where everybody can see you, or a long one round the back.
- **The points are spread wide.** Each side has one that is close to its camp, and one or two are in somebody else's back yard, 100 m and more away. Going for a far one leaves the near one open.
- **With two teams, no camp can see the other.** Straight lines from one to the other run into houses, rocks or water.

## Keeping a match interesting

- **Supply drops.** Every ~7 s **two crates** parachute in, up to six at a time, painted with what is inside so you can decide from across the map whether the detour is worth it. The two are never alike. They come down on open ground, on decks and inside the ruins, never half in a wall and never where a tank cannot drive. It is the only way to get a shield, a speed boost or an attack power-up. A crate waits 30 seconds. For the last three it turns see-through and can still be picked up; if nobody does, it is gone and comes down somewhere else. The crate carries its name, and when you drive over it the name and what it does appear above your tank and on your phone.
- **Streaks and multi-kills.** Two kills in four seconds is a Double Kill; the feed calls out runs of three, five, seven and ten, and tells everyone who ended them.
- **Match point.** When a side is one good push from winning, everybody's phone buzzes.
- **The last 30 seconds.** The clock turns red and pulses.
- **Flag carriers are slower.** Grabbing the flag is the easy half.

## Power-ups

**One button for everybody: Repair.** It fills over time, lights up and buzzes when it is ready, and gives you +50% health. Keyboard players press Q (or `/`).

Everything else **falls out of the sky**. Nobody picks a loadout; you choose a gun and then grab whatever the next crate turns out to be.

| Crate | Colour | Effect |
|---|---|---|
| **Shield** | cyan | A bubble that blocks all damage and softens knockback, up the moment you grab it. No clock on it: it holds until something lands, a direct hit or a blast at the rim alike, and that one hit is what takes it. Breaking it leaves a moment's grace, so a single shotgun volley costs you the shield rather than the shield and the tank behind it. A teammate's blast does not waste it |
| **Kill Shot** | red | Your next shot destroys whoever it hits, however healthy they are. **A shield stops it**, and a near miss is only an ordinary blast. It is the rarest crate, one in eleven, and the glow at the muzzle shows everybody who has one loaded |
| **Black Hole** | orange | Your next shot tears open a black hole where it lands. [What it does](#the-black-hole) |
| **Rapid Shot** | pink | Your next **three shots need no reload**, starting with whatever you were loading. One press, one shot, as fast as you like, and no clock on it: they wait for you. Three glowing shells at the back of the turret count down for everybody to see, three dots under the crosshair for you. Kept down, the trigger fires at the gun's usual pace |
| **Air Strike** | purple | Yours to keep until you use it. **Call** turns your phone into a live map: mark a spot, press **Drop** |
| **Speed Boost** | lime | Twice as fast for 5 seconds |

All three work with every gun, and go exactly where the gun's own shot would go. With a Kill Shot or a Black Hole in hand as well, it is the first of the three. A controller fires by pushing its aim stick out, so there the quick ones follow each other about three a second for as long as it stays out.

A controller shows what you are holding next to the Repair button, and a phone of its own above the health bar. CPU tanks leave them to you, mostly: one only takes a crate that lies on its way, with nobody in its reach to fight.

### The black hole

It stays open for about three seconds and pulls on everything within 10 m, friend, enemy or you:

- **Tanks are dragged in**, faster the closer they are. At full speed you can still drive out of it from about 4 m away. Closer than that you need a speed boost.
- **Shells bend** as they fly past, and the ones that come too close are swallowed. You can hide behind one, or shoot round a corner with it.
- **Then it goes off.** Being in the middle costs 40% of your health, at the edge of the blast 12%, and it throws you clear. A shield stops the damage, not the pull. Your teammates are pulled in as well, but not hurt.

Drop one on a capture point and nobody stays there. Drop one behind somebody and they cannot run.

### The air strike

You hold on to it and play on as normal, gun and all. When you want it, press **Call**, the button under Repair. On a controller the aim side turns into a **live map** of the arena with every enemy on it, moving as they move. The drive stick stays where it was, so you do not have to stop.

Tap or drag to put the mark down, then press **Drop**. **Back** closes the map and keeps the strike for later.

Two jets then cross the map one behind the other and each drops **one heavy shell**, about 1.5 and 2 seconds after the call. The big screen shows the jets and the explosions but **never the mark**.

**Everybody is told that it is coming, and nobody where.** The big screen says whose side it is from. The other players' phones say **Enemy air strike inbound** and buzz, or, if it is their own side's, who called it. That leaves a second and a half to get moving.

What it costs you depends on **how much of your hull is inside the circle**, not on where in it the shells land, and walls do not help:

| Hull inside the circle | Health lost |
|---|---|
| All of it | 50% |
| Half of it or more | 25% |
| Less than half | 15% |

That is for the two shells together, half of it each. A shield stops the first of them, and getting right out of the circle before the second lands spares you the rest. It hurts whoever called it as well, but not their teammates.

## Controls

**A phone of its own:** see [Two thumbs](#two-thumbs).

**A computer, behind your own tank:** see [Mouse and keys](#on-a-computer-with-mouse-and-keys).

**A phone as the controller**
- **Left stick:** drive. The tank goes the way you push, at once. Tanks move at a deliberate pace — they are tanks, and positioning is meant to be a decision you commit to rather than one you can undo at a thumb-flick.
- **Right dial:** aim and fire. There is a dead zone in the middle; past it, the gun points wherever you are pushing, straight away. Push past the dashed circle to shoot, and hold it out there to keep firing. With artillery, drag to place the circle and let go to fire.
- **Start:** before every round, along with your choice of gun. A team game asks once, before the match, along with your side.
- **Spawn:** after being destroyed in a team game. It counts down 3 seconds by itself, unless you touch the guns.
- **Scope** (sniper) or **Aim** (cannon): beside Lock. Turns the phone into the gun's sight, with Fire on the right and the way out at the top right. In the sniper's scope the left stick aims and a pinch zooms. Beside the cannon's barrel the left stick drives and dragging aims.
- **Repair:** the self-heal, when it has filled up.
- **Call:** under Repair. Lights up while you are holding an air strike, and opens its map.
- **Lock:** assist lock on and off. Not shown for artillery.
- **In the other games** the buttons that are of no use are not there. A line at the top says what matters right now: how long the bomb has left, that a zombie is close, that the slab under you is going. As a zombie, push the right dial out to leap.
- Nothing else: the session's mode, number of teams, arena and length are chosen where the game is hosted.
- Phones vibrate on charge, fire, hits, pickups, captures and match point. Each phone shows its live ping.

**A keyboard at the big screen, seen from above.** Press **+ Keyboard player** on the main screen (twice for two people at one keyboard), or **From above** on a second screen. A bar along the bottom shows every key, what it does and what is ready: the gun you have and its reload, how long Repair still takes, and any power-up you are holding.

| | Playing alone, or first at the keyboard | Second at the same keyboard |
|---|---|---|
| Drive, the way the key points on the screen | `W` `A` `S` `D` | arrow keys |
| Aim | mouse | `,` and `.` turn the gun |
| Fire | click or `Space` | `Enter` |
| Pick a gun | `1` `2` `3` `4` | `7` `8` `9` `0`, or `1` to `4` on the number pad |
| Repair | `Q` | `/` |
| Air strike | `E`, to the spot under the pointer | `L`, to the enemy your gun is closest to pointing at |
| Lock | left `Shift` | right `Shift` |
| Tilt the sniper | `R` and `F`, or the mouse wheel | `'` and `;` |
| Mute or unmute yourself, once [voice chat](#voice-chat) is on | `V` | |

<img src="docs/screenshots/keyboard.jpg" alt="The bar with the keys, and an air strike being placed" width="640">

- Before a match, left and right pick your side. `Space` or `Enter` is **Start**, and **Spawn** after you have been destroyed. All of it can be clicked as well.
- A gun picked in the middle of a fight is marked **next**: you come back with it, after you are destroyed or in the next round.
- Hold `E` to see the circle where the jets will strike and let go to send them; `Esc` calls it off. The circle only shows when nobody else is playing on that screen.
- With artillery, hold the button to place the circle under the pointer and let go to fire. Seen from above there is no closer look, so the sniper's barrel tilts ±15° instead. ([Behind your own tank](#on-a-computer-with-mouse-and-keys) there is one, on the right mouse button.)
- Shield and Speed Boost work by themselves. A Kill Shot and a Black Hole go off with your next shot, and Rapid Shot is three of them, one for every press.

**CPU tanks:** add them in the lobby. A phone joining a full lobby replaces a CPU tank. They come to fight: whoever is in reach of their gun goes before a point, a flag or a crate, whoever hits one of them has its attention at once, and in a team game they return to the objective when a fight drags on. They aim the way people do: they need a moment to line up, they are less exact the further away you are and the faster you move, and they miss. One with a sniper keeps its line on you for a second before it fires, so you can see it coming and get out of the way.

## When a session ends

The screen shows the full table: rank, kills, deaths, best streak and accuracy (how many of your shots hit somebody), and whatever counts in that game, such as captures, goals, coins or rounds won. **Every phone shows its own result too** — your rank, your numbers, the team score and the whole board — with a button back to the room-code screen, ready for the next game. Guest screens show the same table as the main one.

<img src="docs/screenshots/phone-results.jpg" alt="The phone's own end-of-session card" width="300">

## Files

| File | What it does |
|---|---|
| `public/index.html` | Page shell and styles for the big screen (host and guest screens) |
| `public/pad.html` | The phone controller, standalone |
| `public/play.html`, `public/play.css` | The game from behind your own tank, on phones and computers: its page and its looks |
| `public/js/play.js` | Its frame loop, and hosting and joining from it |
| `public/js/play-cam.js` | The camera behind the tank, the sky and the shade |
| `public/js/play-touch.js` | The two thumbs: driving, looking, Fire, the artillery's circle, the scope and the cannon's shoulder view |
| `public/js/play-keys.js` | The same at a computer: the mouse, the keys, aiming on the right button, and the tiles that show it all |
| `public/js/play-hud.js` | The sight, names, hits, score and health |
| `public/js/play-map.js` | The small map and the air strike map |
| `public/js/play-own.js` | Moves a guest's own tank at once, and squares it with the host's word afterwards |
| `public/js/play-ui.js` | Its pages: start, lobby, set-up, guns, results |
| `public/js/core.js` | Constants shared by screen and phone: guns, modes, teams, power-ups |
| `public/js/world.js` | Lights, camera, the height field, shores, and putting thousands of small parts together so that they draw as a few |
| `public/js/picture.js` | Who draws: the graphics card, the card with less to do, or the processor, and when to change over |
| `public/js/soft.js` | The same picture without a graphics card, face by face on the processor |
| `public/js/floor.js` | The ground: the brushes that paint it, water, ice and lava, decks, ramps and bridges |
| `public/js/props.js` | Everything that stands on it: walls and houses, trees, cars, trains, boats, furniture, signs |
| `public/js/maps.js` | What an arena is made of, and loading one |
| `public/js/arenas/` | The ten arenas and the two that belong to one game, a file each: terrain, painting, buildings, camps, flags and points |
| `public/js/nav.js` | Where a tank can drive: bot routes, where everybody starts and comes back in, and the places crates may land |
| `public/js/fx.js` | Particles, scorch marks, screen shake and all the sound |
| `public/js/tanks.js` | Tank models, driving over terrain, ballistics, aim guide, damage |
| `public/js/airstrike.js` | The air strike: calling it in, jets, shells and impacts |
| `public/js/blackhole.js` | The black hole: what it pulls on, how it bends shells, its bang and its looks |
| `public/js/ai.js` | CPU tanks |
| `public/js/match.js` | Rounds, teams, respawns, capture points, flags, supply drops |
| `public/js/modes.js` | What the five other games have in common: what a game can change, being thrown about, slippery ground |
| `public/js/modes/` | Those games, a file each: Tank Football, Gold Rush, Ticking Bomb, Infection and Knock-Off, with their rules, their looks and how CPU tanks play them |
| `public/js/step.js` | One step of the match, the same wherever it is hosted |
| `public/js/plan.js` | An arena drawn as a map, for every page that shows one |
| `public/js/ui.js` | The big screen's HUD, lobby, setup dialog and results |
| `public/js/link.js` | Joining: the direct link, the relay, and choosing between them |
| `public/js/net.js` | Hosting, on a screen or a phone: rooms, players, state sync |
| `public/js/view.js` | The guest side, on a screen or a phone: joining, streaming, interpolation |
| `public/js/scope.js` | The picture on the controller, through the sniper's scope or from the cannon's shoulder, drawn there from the same stream |
| `public/js/pad-scope.js` | The controls laid over it |
| `public/js/pad-map.js` | The air strike map on the controller |
| `public/js/voice.js`, `public/voice.css` | Voice chat on every page: the microphone button, the panel, on and off |
| `public/js/voice-hub.js` | Voice chat where the game is hosted: who hears whom, and who is in the same room |
| `public/js/voice-worklet.js` | The sound itself: hearing when somebody talks, telling them from an echo, and playing the others smoothly |
| `public/js/voice-worker.js` | Packs and unpacks voices with the Opus codec, sends them straight to the others as well, repairs what got lost, and listens for people in the same room |
| `public/js/keyboard.js` | Playing on the big screen's picture with a keyboard: keys, mouse and the bar that shows them |
| `public/js/main.js` | The big screen's camera framing and frame loop |
| `public/img/` | Pictures of the arenas for choosing one, and the app icon |
| `public/vendor/` | Three.js r128, qrcode-generator, PeerJS 1.5.4, the Opus codec and the Saira Condensed font, stored locally |
| `server.js` | Local mode only: static server and relay (Node built-ins only) |
| `api/relay.js` | The relay on the website, a Vercel Function |
| `lib/relay.js` | The relay itself, used by both of those |
| `vercel.json` | Serves `public/` with clean URLs (`/play`, `/pad`), and where and for how long the relay runs |

Everything is plain `<script>` tags in load order. There is no bundler and nothing to install.

## Tweaking

- Gameplay numbers (speed, how steep a tank can climb, the kerb it bumps over, how far it stays off walls, how far the sniper tilts, through the scope and on a keyboard, aim assist, the respawn clock) are in `CFG` in `public/js/core.js`. Guns are in `WEAPONS` beside it — a direct gun is `flat: true` and `tilt: 0`, its reach is `v` x `life`, and `dmg` is what a direct hit takes off. `reload` is the time between two shots and `pace` how fast the tank drives with that gun. `sight` says what there is to look down, `'glass'` for the scope and `'shoulder'` for the view beside the barrel (`SHOULDER` in `public/js/tanks.js` is where that camera stands), and `aimed` lists whatever is different about the gun for as long as somebody does. `hang` and `drop` are the flat-then-fall shape: it carries no weight for the first `hang` of its life, then enough to have sunk `drop` metres as its range runs out. `splash` is the blast radius, though anything within 1.95 m counts as a direct hit, and `rim` how much of the damage is left at its edge. Modes are in `MODES`, along with the guns of those games where guns do something else (`knock` is how hard a shot throws a tank and `kick` how hard it kicks the ball), crate contents in `PICKUPS` and how often each one turns up in `DROP_BAG`, the speed boost in `BOOST`, Rapid Shot in `RAPID`, the air strike's damage in `STRIKE_HARM` and its circle in `STRIKE_RADIUS` (its jets and timing at the top of `airstrike.js`), how often and how many crates drop and how long they wait in `DROP`, and the Domination difficulty curve in `ZONE_EFFORT` / `ZONE_WORTH`.
- Each arena is one call of `arena({ … })` in a file of its own in `public/js/arenas/`, and the order of the `<script>` tags in `index.html` and `play.html` is their order in the menu. It has its colours, a `land()` that lays out decks, ramps, water, ravines and bridges, a `paint()` for the bare ground and an `art()` for what is painted on it, a `build()` that places walls, houses and props, and `zones` for the team modes: camps (`at`), flags and capture points for each number of teams, and optionally the other places a side comes back to (`posts`), which are looked for if there are none. Where people start in a free-for-all is worked out from the ground itself. The same lists drive the picture and the driving rules, so what you see is what stops you. All arenas have the size in `CFG.arena` and `CFG.deep`, half of each side in metres.
- **When a change means old pages would no longer work with new ones** (a new button, a new message between phone and screen), raise `BUILD` in `public/js/core.js` and `PAGE_BUILD` in `public/pad.html` to the same new number. That is what turns outdated phones and screens away instead of letting them join half-working.
- The numbers of each of the five other games are at the top of its file in `public/js/modes/`: how heavy the ball is, how many coins lie about, how long a bomb burns, how fast the floor goes. The top of `public/js/modes.js` lists everything a game can decide for itself, for whoever wants to add one.
- Tank looks are all in `buildTank()` in `public/js/tanks.js`.
- Behind your own tank, how far back the camera sits is in `Cam` in `public/js/play-cam.js`. How much the turret turns for every bit you drag is at the top of `public/js/play-touch.js`, and for the mouse and the arrow keys at the top of `public/js/play-keys.js`.
- Local mode: set the port with `PORT=9000 node server.js`, or `HOST_IP=192.168.x.x` if the QR code picks the wrong network adapter.
