# Chef Showdown · gameplay checks

Scope: Classic and **shared-kitchen** Versus, all ten stage presets across four kitchens. The mirrored team mode and campaign are separate. The reference is archived public gameplay, not a live comparison with a particular release.

## What can be checked on screen

- **All six Score Attack stages match.** [Lead designer Ioana Cazacu’s portfolio](https://www.ioanadesigns.com/chef-showdown) contains the [stage picker](https://static.wixstatic.com/media/c380b0_6152a3c67a3b48d8899ac7a4e2517291~mv2.png). It shows Normal Burger Diner, Normal Sushi Street, Pro Burger Diner, Pro Happy Hour, Chill Waffle Lodge and Pro Waffle Lodge in the same order as `shared/showdownStages.js:84–89`. Unlike Burger and Sushi, Happy Hour and Waffle use generic station rails here. The picker confirms names and difficulties, not detailed layouts or timing.
- **Player counts differ from the designer’s description.** The [designer](https://www.ioanadesigns.com/chef-showdown) lists “PvE: 1-8 player strike out mode” and “1v1: best score in a given timeframe”. I filled two in-memory rooms with 15 sample members each and checked the simulation snapshots. Classic admitted **10 active chefs** and five spectators; shared Versus admitted **8 active chefs** and seven spectators. Classic overrides the common eight-chef limit; shared Versus allows 1–4 per side (`server/rooms.js:61–69,129,217–223`, `shared/constants.js:4–5`). The portfolio describes a design that changed during soft launch, so this comparison cannot settle the limits of every release.
- **Burger Diner:** [Discord’s Mojiworks case study](https://discord.com/build-case-studies/mojiworks) embeds a [short gameplay clip](https://cdn.prod.website-files.com/625fe439fb70a9d901e138ab/66ba75e75e5b533c1df6ec56_66ba75c4a0ae20d42b8ce12a_mojiworks_shorter_1_1.gif). The opening shows three hearts, a transition to round 2, and $7 fries with a +$4 tip. A fresh local Classic fries ticket served immediately emitted `basePoints: 7, tip: 4, points: 11`. This confirms one payout, not every tip threshold.
- **Sushi Street:** The second half of that clip shows two scores, one kitchen and **four tickets with 91 seconds showing**. Our two-, four- and eight-player offline runs had **three** at 91 seconds remaining (1:31 on our HUD). The fourth appeared 9.60 seconds into play, at 1:30. This is a visible difference in the opening, not a measurement of the original spawn algorithm: the source is edited, and the exact build and rounding are unknown. Our 3.5-second second-customer cooldown and subsequent 3-second intervals determine the opening alongside the slot gates. See `shared/simulation.js:505,860–862,920–930`, `client/src/ui/HudUI.js:24–28`.
- The [Heroic Labs gameplay still](https://heroiclabs.com/blog/mojiworks/) shows tea and prep boards on the left, rice and holding spaces on the right. Our measured layout agrees on these broad placements (`shared/showdownLayouts.js:13–20`). This does not verify tile coordinates. The footage also shows upright chefs with bright coats and dishes raised off to one side.

## Local timing and prices

Offline `ChefShowdownSim`, seed 31, two players, no actions for opening cadence. Separately invoked the game’s station interactions and stepped each station at 30 Hz. Table rounds to nominal seconds; observed completions fell one simulation step after each listed whole second. Rice starts stocked and was emptied before measuring the refill. Timers and prices in this table describe **our build**.

| Kitchen | Prep time | Ticket values before tips and multipliers |
|---|---|---|
| Burger Diner | Patty 6 s, fries 8 s, soda 4 s. Pro: fries 7 s, soda 5 s. | Burger $10, fries $7, soda $5, salad $3. Pro adds salad burger $12. |
| Sushi Street | Three rice portions per 10 s refill; tea 5 s. | Rice, salmon, omelette, tea: Classic $3/$7/$10/$5; Versus $5/$9/$9/$5. |
| Happy Hour | All six drink generators 4 s. | All drinks $5. Classic is Pro. |
| Waffle Lodge | Waffle 6 s, chocolate 11 s. | Waffle $5, cream $7, chocolate $2, sprinkled chocolate $4 ($5 Versus). Pro adds maple $7 and marshmallow $4. |

Evidence: `shared/showdownStages.js:11–94`, `shared/showdownStations.js:17–34,54–108`. All six Classic presets ended on depleted hearts when left unattended. All four shared Versus presets timed out at the configured 99 seconds (99.03 elapsed at 30 Hz). No server, saves or external accounts were involved.

## Rules to treat as estimates

- The round schedules are explicitly representative. Pro opening slots are assumed; the late game cycles three scripts from round 18. Do not use them as a frame-accurate reference (`shared/showdownStages.js:38–46,65–70,124–131`).
- Shared Versus forces a wildcard third and a delivery sixth in each nine-ticket cycle. Initial tickets, time extensions of 36.5% on partial serves, the final-dish team payout, and tip cutoffs of one-third and two-thirds are local rules. One short clip cannot establish all of them, or the original clock’s starting value (`shared/simulation.js:415–436,1652–1654,1721–1757`).
- Serving prioritizes the chosen window, then checks the rest of the line for matching dishes. In shared Versus this can complete an order at a different window for the serving team. The public examples do not establish whether the original allowed this (`shared/simulation.js:1616–1668`).
- Tapping a station, customer or tile queues an action; the queue holds four. Movement keys, dash, swap and interact are additional local bindings (`client/src/main.js:202–214,793–825`, `shared/constants.js:6`). The footage alone does not establish the original bindings or queue cap.

## Visual checks

The side-by-side captures use the local lobby/results stage and game renderer with controlled simulation snapshots, sample portraits and a plain backdrop for the showcase. They omit the surrounding menus and HUD. Separate full-screen checks exercise the lobby and results with reduced motion. The movement preview uses staged inputs, including a chopping pose; the four shared kitchens do not require manual chopping. Phone views are browser viewports, not physical device tests.

- Compare [the lobby](after/lobby-comparison.png), [Burger Diner](after/burger-comparison.png), [Sushi Street at 390 px](after/sushi-small-comparison.png) and [the results poses](after/results-comparison.png). The hats sit on the helmet, and the two items are separated in both front-facing carry examples. Side views can still place one item behind the other.
- I checked all five hats at full forward lean in [phone](after/dash-phone-detail.png) and [desktop](after/dash-desktop-detail.png) close-ups. The new tilt kept all five pairs of eyes visible. The [profile test](after/profile-small.png) replaced the fallback, removed the sample, and restored it from cache on the same chef.
- In [48 staged animation frames](after/movement.gif) the portrait surfaces stayed camera-facing, the knee deformation stayed in range, and the held dishes retained uniform scale. The [Happy Hour](after/happy.png) and [Waffle Lodge](after/waffle-small.png) examples show four chefs with different drinks and dishes.
- **Crowding remains possible.** In a deliberately crowded [ten-chef scene](after/full-small.png), labels can cross a neighboring chef. In the four-chef results lineup, the weekly board clips the left edge of a teammate on desktop, and the mobile labels crowd together. The [original desktop](original-crowded/ui-results-full.png) and [original phone](original-crowded/ui-results-full-small.png) captures reproduce these layout issues. The [updated desktop](crowded/ui-results-full.png) and [updated phone](crowded/ui-results-full-small.png) use the same test roster.

## Verification

The project’s 91 tests passed. The production build succeeded with a large-bundle warning. Those checks establish local behavior and buildability, not a match to the original. The visual checks ran in Chrome with local snapshots and a sample avatar, without a live Discord session. The isolated preview blocked the development server’s hot-reload connection; the page loaded over HTTP and screenshots were taken from fresh runs.
