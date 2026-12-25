# Gatecrash

A 3D gate-runner for your phone. Shoot gates to grow their numbers, fly through the good ones, and evolve one sheet of paper through 12 aircraft into a starship.

It is an installable web app (PWA): open the site on a phone, choose **Add to Home Screen**, and it runs full screen with its own icon, offline.

## Develop

```
npm install
npm run dev      # http://localhost:5173
npm test         # rules + bot-played balance checks
npm run build    # outputs dist/, including the offline service worker
```

Dev-only URL options: `?level=10&up=12&coins=9999`, `&go` starts at once, `&bot` flies for you.

## Layout

| Path | What |
| --- | --- |
| `src/core/` | Pure game rules, no graphics: tuning tables (`data.ts`), level generator (`level.ts`), simulation (`sim.ts`), autopilot (`bot.ts`) |
| `src/view/` | Three.js rendering: aircraft, worlds, effects, in-world text |
| `src/ui.ts`, `src/style.css` | Menus and HUD |
| `src/audio.ts` | Synthesised music and sound effects |
| `src/save.ts` | Progress, stored on the device |
| `tests/` | A bot plays a 60-level career to catch difficulty spikes |

Almost everything worth tweaking is in `src/core/data.ts`. All models, sounds and icons are generated from code.
