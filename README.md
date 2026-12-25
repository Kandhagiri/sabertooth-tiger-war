# Saber Volt: Jungle War

A fast-paced 2D ground-combat web game starring a **Blue Saber-Toothed Tiger** equipped with crackling **electric wings** and a **back-mounted laser gun turret**, fighting waves of **Mutant Dragons** and towering bosses across a lush jungle.

## How to Play

Open `index.html` directly in any modern browser, or serve locally:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Deploy to GitHub Pages & Install Offline on iPad

This project is a ready-to-host **Progressive Web App (PWA)** (`manifest.webmanifest`, `sw.js`, `.nojekyll`, and app icons in `assets/icons/`).

1. Create a public repository on GitHub (for example `saber-volt-jungle-war`).
2. Push this folder to GitHub:
   ```bash
   cd /Users/gayathri/.gemini/antigravity/scratch/blue-saber-tiger-war
   git init
   git add .
   git commit -m "Initial Saber Volt PWA release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/saber-volt-jungle-war.git
   git push -u origin main
   ```
3. In GitHub → **Settings → Pages**, select **Deploy from a branch** → **`main`** / **`/ (root)`** and save.
4. Open the live `https://<your-username>.github.io/saber-volt-jungle-war/` URL **once** in iPad Safari while online, then tap **Share → Add to Home Screen**. It launches full-screen like a native app and works offline afterward (Service Workers require HTTPS such as GitHub Pages or `localhost`).

## Controls

| Action | Input |
| :--- | :--- |
| Run on jungle ground | `A` / `D` or `Left` / `Right` |
| Jump, Electric Wing Double-Jump & Glide | `W` / `Up` / `Space` (hold in air to glide) |
| Drop through mossy platform | `S` / `Down` + Jump |
| Aim & fire back-mounted laser turret | Move mouse + Left-Click (or hold `J` / `Z` for auto-aim) |
| Piercing Hyper Laser Beam (uses 35% charge) | Right-Click, `E`, `Shift`, or **Laser Beam** button |
| Electric Wing Burst (shocks nearby dragons, reveals cloaked dragons & cures poison) | `Q`, `C`, or **Wing Burst** button |
| Razor-Claw Scratch (slashes & knocks Mutant Dragons down!) | `F`, `V`, or **Scratch** button |
| Saber-Tooth Pounce (breaks armor, knocks down & refills laser charge) | `X`, `K`, or **Pounce** button |
| Storm Nova Ultimate (wipes out 5+ dragons on screen, clears poison & chunks bosses) | `R`, or **⚡ Storm Nova** button |
| Invisible Armor Shield (shields you & entire Tiger Army for 6s) | `G`, or **🛡 Shield** button |
| Pick upgrade between stages | Click card or press `1`, `2`, `3` |
| Toggle fullscreen | **⛶ Fullscreen** button (`Esc` to exit) |
| iPad / touch controls | Auto-enabled translucent bottom-left move/jump pad & bottom-right superpower buttons (**Touch Pad** button toggles on/off) |

## Features

- **Invisible Armor Shield (`G`):** Wraps you and your entire Blue Tiger Army in a translucent refractive armor shell for **6 seconds**—blocking 100% of attacks, projectiles, acid, and poison while nudging nearby dragons back so you can escape safely (12s cooldown).
- **Blue Saber-Toothed Tiger Army:** 4 companion Blue Saber-Toothed Tigers flank your Alpha leader (5-tiger army) and mimic every movement, jump/glide, laser volley, Hyper Laser Beam, Claw Scratch, Saber Pounce, Electric Wing Burst, and Storm Nova Ultimate—automatically reinforcing if downed, and expandable with the **Reinforce Tiger Army** upgrade between stages.
- **Storm Nova Ultimate (`R`):** Calls down sky-to-ground thunderbolts and a screen-wide electric shockwave that obliterates all non-boss mutant dragons on screen at once (5+ multi-KOs), clears poison/acid hazards, cures poison, and chunks bosses for 40% HP.
- **Photorealistic VFX Sprites & Multi-Stage Worlds:** Movie-grade cutout sprites and 3 distinct stage backdrops in `assets/sprites/` (`jungle_bg.jpg` Emerald Canopy Front, `jungle_bg_2.jpg` Ancient Temple Ruins, `jungle_bg_3.jpg` Mutagen Volcano Clearing—each with matching platforms & atmosphere—plus `hero_tiger.png`, `dragon_stalker.png`, `dragon_wyvern.png`, `dragon_phantom.png`, `dragon_brute.png`, and `dragon_boss.png`).
- **3 Jungle Stages + Endless Mode:** Emerald Canopy Front (**Venomclaw Rex**), Ancient Temple Ruins (**Twinfang Hydra-Drake**), and Mutagen Volcano Clearing (**Apex Dreadwing**).
- **Mutant Dragon Enemies:** Stalker Drakes, Acid-Wing Wyverns (leave sizzling acid puddles), Armored Spike-Dragons, and **Phantom Venom-Drakes** (turn nearly invisible, fire sizzling **Poison Beams**, leave **Poison Clouds**, and inflict Poison that Electric Wing Burst cures & reveals).
- **Upgrades:** Twin-Barrel Laser, Supercharged Beam, High-Voltage Wings, Titanium Saber Fangs, Jungle Armor, and Overclocked Core.
- **Procedural Audio:** Built-in Web Audio API synthesizer (`Sound: Off` by default, toggleable anytime).
