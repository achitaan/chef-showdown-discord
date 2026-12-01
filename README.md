# 🍳 Chef Showdown — Discord Activity & Multiplayer 3D Cooking Game

A faithful, high-craft recreation of Discord's beloved **Chef Showdown** (originally by Mojiworks) built for fun solo play, browser play with friends, and native **Discord Activities** inside Voice Channels — expanded with a **20-level Culinary World Campaign** across **5 distinct restaurants**!

## ✨ Features

- **20 Handcrafted Campaign Levels across 5 Culinary Worlds (60★ Total)** — Every level has its own unique interior map geometry, floor palette, themed 3D props (diner columns, bamboo zen lanterns, marble planters, terracotta cacti, stone pillars), progressive menu, VIP pacing, and 3-star score thresholds, playable in **Co-op Rush**, **Endless Shift**, and mirrored **Showdown PvP**!
- **3D Isometric Stylized Kitchens (Three.js)** — Warm sunlit kitchens with checkered floors, sizzling grills, deep fryers, animated chopping boards, rice cookers, waffle irons, Agua Fresca taps, domed brick pizza ovens, fire hazards, and particle effects.
- **3 Game Modes**:
  - **Co-op Rush** — Beat the clock (1:30 / 2:30 / 3:00) with escalating combos (`x1` → `x4 FEVER!`) and Rush Hour 2x Tips!
  - **Endless Shift** — Survive endless waves with 3 Kitchen Hearts and spend earned coins in the between-wave **Upgrade Shop** (Turbo Sneakers, Pro Appliances, Razor Knives, Non-Stick Coating, Cozy Music, Golden Tip Jar, VIP Apology Cake).
  - **Showdown PvP** — Head-to-head Team Chili vs Team Berry in mirrored side-by-side kitchens with identical synchronized orders, live Tug-of-War scoreboard, and earnable **Showdown Power-Ups** (Turbo Rush, Flash Cook, Impatient VIP, Chili Smoke).
- **Signature Action-Queue + Direct Controls**:
  - **Click / Tap Stations & Customers** to chain up to **4 queued actions** with smart grid pathfinding and glowing numbered markers!
  - **WASD / Arrow Keys + Space/E + Shift Dash + C Combine + Q Swap** work seamlessly alongside mouse/touch!
  - **2-Hand Carry System** with Smart 1-Tap Appliance Swap (grab cooked patty & drop raw patty in one click!).
- **8 Adorable Animal Chefs & 5 Hats** — Starring **Ricky Raccoon**, Felix Fox, Mochi Cat, Biscuit Pup, Barnaby Bear, Pip Bunny, Wasabi Frog, and Bao Panda.
- **Built-In AI Sous-Chef & Rival Bot** — Toggle an AI partner for solo/duo shifts or battle an AI rival team in Solo Showdown PvP across all 20 levels!
- **Spectator Mode & Live Cheer Emotes** — Up to **15 participants** per kitchen (up to 8 active chefs + spectators cheering live emotes).
- **Discord Embedded App SDK (`@discord/embedded-app-sdk`) + Persistent Server Leaderboards** — Auto-joins Voice Channel members into the same room with real Discord names & avatars, plus Global, Solo, and Top Server leaderboards.

---

## 🗺️ 20-Level World Campaign

| World | Lv | Level Name | Map Layout | Featured Dishes |
| :--- | :---: | :--- | :--- | :--- |
| **1. Burger Diner** | 1 | Diner Opening | Open Floor | Classic Burger, Crispy Fries, Fizzy Soda |
| | 2 | Rush Hour Counter | Center Island | + Cheeseburger |
| | 3 | Double-Decker Alley | Twin Columns | + Veggie Burger |
| | 4 | Highway Drive-Thru | Diagonal Split (3 Grills) | + Deluxe Burger |
| **2. Sushi Bar** | 5 | Bamboo Counter | Open Izakaya | Salmon Nigiri, Tuna Nigiri, Matcha Tea |
| | 6 | Izakaya Island | Chop Island | + Kappa Maki |
| | 7 | Koi Courtyard | Zen Lantern Pillars | + Avocado Maki |
| | 8 | Omakase Grand Bar | U-Bar Master (3 Cookers) | + Dragon Roll |
| **3. Waffle Bistro** | 9 | Morning Sun Cafe | Sunny Floor | Maple Waffle, Fresh Fruit Cup, Caramel Latte |
| | 10 | Berry Brunch Island | Marble Island | + Berry Cream Waffle |
| | 11 | Patisserie Maze | S-Curve Bars | + Choco Banana Waffle |
| | 12 | Royal Tea Party | Cross Banquet (4 Irons) | + Royal Sundae Waffle |
| **4. Taco Cantina** | 13 | Street Food Cart | Open Cart | Street Taco, Tortilla Chips, Lime Agua Fresca |
| | 14 | Plaza Fiesta | Cantina Bar | + Cheesy Taco, Chips & Guac |
| | 15 | Salsa Express | Split Express Lane | + Fiesta Taco |
| | 16 | Midnight Mercado | Diamond Plaza (3 Grills) | + Supreme Taco |
| **5. Brick Oven Pizzeria** | 17 | Corner Slice Shop | Open Hearth | Cheesy Garlic Bread, Margherita Pizza, Italian Soda |
| | 18 | Trattoria Hearth | Dough Island | + Pepperoni Pizza |
| | 19 | Nonna's Kitchen | Twin Benches | + Garden Veggie Pizza |
| | 20 | Grand Chef Finale | Master Arena (4 Ovens) | + Supreme Pizza |

---

## 🚀 Quick Start (Play Locally or With Friends)

```bash
npm install
npm run dev
```

- Open `http://localhost:5173` (or run production build: `npm run build && npm start` and open `http://localhost:3000`).
- Pick any of the **20 levels** across the 5 World tabs, then click **PLAY LV X** for instant solo play or click **Create Friends Room** and share the 4-letter code / invite link!

---

## 🎮 Running Inside Discord as a Real Discord Activity

1. **Create an Application** at [Discord Developer Portal](https://discord.com/developers/applications) → click **New Application** → name it **Chef Showdown**.
2. **Enable Activities**:
   - In the left sidebar, open **Activities → Settings** and toggle **Enable Activities**.
   - Under **OAuth2 → General**, copy your **Client ID** and **Client Secret**, and add `https://127.0.0.1` as a Redirect URI if prompted.
3. **Configure Environment**:
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in `.env`, then build & start:
   ```bash
   npm run build
   npm start
   ```
4. **Expose via HTTPS & Map URLs**:
   - Host the included `Dockerfile` on Railway, Render, Fly.io, or Cloud Run — **or** for instant local testing with friends, run a quick Cloudflare Tunnel:
     ```bash
     cloudflared tunnel --url http://localhost:3000
     ```
   - In Discord Developer Portal → **Activities → URL Mappings**, map prefix `/` to your HTTPS tunnel/host domain (without `https://`, e.g. `your-app.up.railway.app`).
   - Both `/api/*` + `/.proxy/api/*` and `/ws` + `/.proxy/ws` are pre-wired on the server!
5. **Launch in Discord**:
   - Join any Voice Channel on your test server, click the **Rocket (Start an Activity)** icon, select **Chef Showdown**, and cook with your friends!

---

## 🧪 Running Automated Tests

```bash
npm test
```

Verifies all 20 campaign levels (unique geometry, zero overlap, full BFS station reachability, mirrored Versus parity, Taco Cantina & multi-step recipes, AI Sous-Chef playability across all 20 maps, and live multiplayer WebSocket rooms).
