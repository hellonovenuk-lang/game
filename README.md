# Airmail

A 3D flying game for your phone. Launch a paper plane, steer it with one thumb, and stretch every flight with fuel, lift and a good glide. Spend the pay on upgrades, evolve through 12 aircraft, and deliver the mail to the next airport.

It is an installable web app (PWA): open the site on a phone, choose **Add to Home Screen**, and it runs full screen with its own icon, offline.

## Develop

```
npm install
npm run dev      # http://localhost:5173
npm test         # flight model + bot-played balance checks
npm run build    # outputs dist/, including the offline service worker
```

Dev-only URL options: `?route=4&up=9&cash=9999`, `&go` starts at once, `&bot` flies for you.

## Layout

| Path | What |
| --- | --- |
| `src/core/` | Pure game rules, no graphics: tuning tables (`data.ts`), route generator (`route.ts`), flight model (`sim.ts`), autopilot (`bot.ts`) |
| `src/view/` | Three.js rendering: aircraft, worlds, effects, in-world text |
| `src/ui.ts`, `src/style.css` | Menus and HUD |
| `src/audio.ts` | Synthesised music and sound effects |
| `src/save.ts` | Progress, stored on the device |
| `tests/` | Physics checks, plus a bot that plays a 12-route career to catch difficulty spikes |

Almost everything worth tweaking is in `src/core/data.ts`. All models, sounds and icons are generated from code.
