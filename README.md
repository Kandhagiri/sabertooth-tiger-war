# Saber Volt: Jungle War

A fast-paced 2D ground-combat web game starring a solo **Blue Saber-Toothed Tiger** equipped with crackling **electric wings** and a **5-gun spread laser turret**, fighting waves of **Mutant Dragons** and towering bosses across a lush jungle.

## How to Play

Open `index.html` directly in any modern browser, or serve locally:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Deploy to GitHub Pages & Install Offline on iPad

This project is a ready-to-host **Progressive Web App (PWA)** (`manifest.webmanifest`, `sw.js`, `.nojekyll`, and app icons in `assets/icons/`).

1. Create a public repository on GitHub (for example `sabertooth-tiger-war`).
2. Push this folder to GitHub:
   ```bash
   cd /Users/gayathri/.gemini/antigravity/scratch/blue-saber-tiger-war
   git init
   git add .
   git commit -m "Initial Saber Volt PWA release"
   git branch -M main
   git remote add origin https://github.com/Kandhagiri/sabertooth-tiger-war.git
   git push -u origin main
   ```
3. In GitHub → **Settings → Pages**, select **Deploy from a branch** → **`main`** / **`/ (root)`** and save.
4. Open `https://kandhagiri.github.io/sabertooth-tiger-war/` in iPad Safari while online, then tap **Share → Add to Home Screen**.
5. **Important iPadOS step:** Open the new **Home Screen icon once while still on Wi-Fi** and wait for the **`✓ Offline Ready`** toast (or check **🗺 Stages → Offline status**). iPadOS isolates Home Screen app storage from Safari, so the icon needs to cache once before you turn on Airplane Mode. Plain `http://` LAN IPs (like `192.168.x.x:8080`) cannot enable offline Service Workers—always install from the `https://` GitHub Pages link.

## Controls

| Action | Input |
| :--- | :--- |
| Run on jungle ground | `A` / `D` or `Left` / `Right` |
| Jump, Electric Wing Double-Jump & Glide | `W` / `Up` / `Space` (hold in air to glide) |
| Drop through mossy platform | `S` / `Down` + Jump |
| Aim & fire 5-gun spread laser turret | Move mouse + Left-Click (or hold `J` / `Z` for auto-aim) |
| Toggle Spread / Focused 5-gun fire | `T`, **5-Gun** button, or in-screen **Spread / Focus** button |
| Piercing Hyper Laser Beam (uses 35% charge) | Right-Click, `E`, `Shift`, or **Laser Beam** button |
| Electric Wing Burst (shocks nearby dragons, reveals cloaked dragons & cures poison) | `Q`, `C`, or **Wing Burst** button |
| Razor-Claw Scratch (slashes & knocks Mutant Dragons down!) | `F`, `V`, or **Scratch** button |
| Saber-Tooth Pounce (breaks armor, knocks down & refills laser charge) | `X`, `K`, or **Pounce** button |
| Storm Nova Ultimate (wipes out 5+ dragons on screen, clears poison & chunks bosses) | `R`, or **⚡ Storm Nova** button |
| Invisible Armor Shield (shields you for 6s) | `G`, or **🛡 Shield** button |
| Freeze Opponents (freezes all dragons in place for 29s) | `B`, or **❄ Freeze** button |
| Pause / Resume game | `P`, `Esc`, **⏸ Pause** button, or in-screen top-right `⏸` button (auto-pauses when switching tabs/apps) |
| Pick upgrade between stages | Click card or press `1`, `2`, `3` |
| Toggle fullscreen | **⛶ Fullscreen** button (`Esc` to exit) |
| iPad / touch controls | Auto-enabled translucent bottom-left move/jump pad & bottom-right superpower buttons (**Touch Pad** button toggles on/off) |

## Features

- **Solo 5-Gun Spread Laser Turret (`T` to toggle Spread/Focus):** One fully solid Blue Saber-Toothed Tiger commands a 5-barrel spread array for both rapid Laser bolts and Hyper Laser Beam barrages—toggle anytime between wide fan **Spread** and concentrated **Focus** fire, and upgrade to **7-Gun Mega Spread** and **Piercing Spread Bolts** between stages.
- **Pause / Resume (`P` / `Esc`):** Freeze combat cleanly on desktop or iPad (with automatic pause when switching tabs/apps).
- **Blood Splash Damage Feedback:** Taking a hit renders a crisp crimson splash burst and splatter ring around your tiger without turning the tiger transparent.
- **Cryogenic Freeze Power (`B`):** Encases every opponent (including newly spawned dragons and cloaked Phantom Venom-Drakes) in solid ice right where they stand for **29 seconds**, clearing active enemy projectiles so you can finish them off cleanly (18s cooldown after ending).
- **Invisible Armor Shield (`G`):** Wraps your tiger in a translucent refractive armor shell for **6 seconds**—blocking 100% of attacks, projectiles, acid, and poison while nudging nearby dragons back so you can escape safely (12s cooldown).
- **Storm Nova Ultimate (`R`):** Calls down sky-to-ground thunderbolts and a screen-wide electric shockwave that obliterates all non-boss mutant dragons on screen at once (5+ multi-KOs), clears poison/acid hazards, cures poison, and chunks bosses for 40% HP.
- **20 Goal-Based Stages & Stage Map (`🗺 Stages`):** Journey forward through **20 unique stages**—each with a physical **Destination Warp Gate Landmark** (`Sunlit Shrine`, `Mossy Warp Arch`, `Glacial Beacon`, `Crown of the Wilds`, and more), progress meter, and live right-edge distance indicator. Milestone **Stages 5, 10, 15, and 20** feature Guardian Bosses guarding the gate (**Venomclaw Rex**, **Frostback Titan**, **Twinfang Hydra-Drake**, **Apex Dreadwing**)—defeat the Guardian to unlock the portal and step through to clear! Progress saves locally, and the **🗺 Stages** button lets you jump straight to any stage anytime.
- **9 Photorealistic Enemy Creatures (Mixed Per Stage):** Mutant **Stalker Drakes**, **Acid-Wing Wyverns**, **Armored Spike-Dragons**, **Phantom Venom-Drakes** (cloaking + poison beams), plus 4 new creatures—**Giant Venom Scorpions** (arcing venom globs), **Titan Stone Gorillas** (jumpable ground-pound shockwaves), **Canopy Shadow Spiders** (drop on silk threads & spit slowing webs), and **Apex Jungle Raptors** (high-speed leaping predators).
- **6 Photographic Biomes, Platforms & Weather Hazards:** Emerald Jungle (`log`), Ancient Temple Ruins (`stone`), Mutagen Volcano (`obsidian` + falling meteors), Toxic Bioluminescent Swamp (`plank` + acid rain), Frozen Ice-Age Ravine (`ice` + snow/blizzard headwind), and Scorched Red-Rock Canyon (`sandstone` + sandstorms), plus storm lightning stages.
- **Upgrades:** 7-Gun Mega Spread, Piercing Spread Bolts, Supercharged Beam, High-Voltage Wings, Titanium Saber Fangs, Jungle Armor, and Overclocked Core.
- **Procedural Audio:** Built-in Web Audio API synthesizer (`Sound: Off` by default, toggleable anytime).
