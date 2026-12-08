# DCSC // UPTIME 1337

> **03:14:15 UTC — Friday Deployment Incident.**
> Someone ran `git push --force origin prod`. Grab your ESD wrist strap, crack a Club-Mate, flash weapon firmware mods, and sprint down the Cold Aisle to defend five-nines (`99.999%`) SLA uptime.

## Features
- **Tight Action-Platformer Side-Scrolling**: Variable jump height, coyote time, jump buffering, ESD double-jump, aerodynamic slide under live 480V cables, and `kill -9` invulnerable phase-dash.
- **4 Switchable & Upgradeable Weapon Mods (`MK-I` → `MK-III`)**:
  - `[1]` **ICMP PING**: Rapid precision cyan bolts (upgrades to twin parallel streams).
  - `[2]` **SYN-FLOOD**: 3/4/5-way packet shotgun spread that shreds crowds and 503 racks.
  - `[3]` **TRACEROUTE RAIL**: Piercing high-velocity amber rail beam that slices through entire rows of enemies.
  - `[4]` **DDoS BOUNCER**: Ricochet UDP-53 mortar that bounces off floor/trays and detonates with AoE splash damage.
- **Interactive `ERR 503` Server Racks**: Shoot or press `E` near blinking red racks to hot-swap drives (`200 OK`), restore SLA integrity, and pop guaranteed weapon mods & pickups.
- **5 Escalating Datacenter Bosses + Endless Mode**:
  - **SEC-01**: `IT'S ALWAYS DNS` (Monolithic Port `:53` Recursive Resolver)
  - **SEC-02**: `LVV // LOW VOLTAGE VENDOR` (Unbadged hi-vis contractor wielding glowing OS2 yellow & OM4 aqua fiber-optic cable whips, sweeping fiber lassos & bouncing fiber spools)
  - **SEC-03**: `KERNEL PANIC 0xDEADBEEF` (Overclocked H100 Thermal Mech)
  - **SEC-04**: `BGP HIJACKER // AS666` (Teleporting Octo-Router with fiber tethers, sine-wave route leaks & `502 BAD GATEWAY` ceiling slams)
  - **SEC-05**: `THE CLOUD BILL ($999K/MO)` (Orbiting `EGRESS` / `NAT-GW` billing overlord with shootable homing `AUTO-SCALE $$$` missiles & invoice slams)
  - **SEC-06**: `QUANTUM OVERCLOCK // ENDLESS 1337` (Infinite rotating 5-boss gauntlet)
- **Rogue Datacenter Otter**: Occasionally scurries through the Cold Aisle chewing fiber — getting hit by it temporarily slows your blaster fire rate (`-55%` cadence for 5.5s).
- **Konami-Code God Mode (`↑ ↑ ↓ ↓ ← → ← → B A`)**: Works on Title, Pause, or mid-run — grants `UID=0 GODMODE` (`100.000%` invulnerable SLA, all 4 weapon mods at `MK-III`, triple-speed `kill -9` dash, and floating pixel crown). Re-enter to toggle back off.
- **Procedural Web Audio Synth**: 100% dependency-free chiptune bassline & weapon/datacenter SFX via Web Audio API (toggle mute with `M`).
- **Cross-Device Persistent Global Leaderboard**: Backed by Cloudflare Workers + D1 (`GET/POST /api/leaderboard`) so high scores persist across phones, tablets, and desktops — with automatic `localStorage` caching and offline score sync queue when playing offline as a PWA.

## Controls
| Action | Keys / Input |
|---|---|
| Move Left / Right | `A` / `D` or `←` / `→` |
| Jump / Double Jump | `W` / `↑` / `Space` |
| Slide / Duck (under 480V cables) | `S` / `↓` |
| Fire Active Weapon Mod | `J` / `Z` / `F` or `Left Click` (supports pointer aim) |
| Switch Weapon Mod | `1`–`4` or `Q` (or click HUD mod slot) |
| `kill -9` Phase Dash | `Shift` / `K` / `X` |
| Hot-Swap `503` Rack | `E` (or shoot 3×) |
| Konami God Mode (`UID=0`) | `↑ ↑ ↓ ↓ ← → ← → B A` |
| Pause / Mute / CRT Scanlines | `P` (or `Esc`) / `M` / `C` |

## Mobile & Home-Screen App (PWA)
- **Install on iOS**: Open `https://uptime1337.kaderade.com` in Safari → tap **Share** (`⎋`) → **Add to Home Screen** (launches fullscreen offline with custom `1337` app icon).
- **Install on Android**: Open in Chrome → tap **INSTALL APP** (or browser menu → **Install app**).
- **Handheld Touch Gamepad**: Slide-across multi-touch D-pad (`◀` / `▼ SLIDE` / `▶`), `AUTO` fire toggle, `MOD` switcher, `KILL-9` dash/hot-swap, haptic feedback, and automatic Portrait handheld deck + Landscape floating translucent controls.

## Run Locally
Zero dependencies or build steps required — serve the directory with any static HTTP server:

```bash
python3 -m http.server 8080
# Then open http://localhost:8080
```
