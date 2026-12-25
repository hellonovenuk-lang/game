# Clear skies

One list for the day. Email that needs you, bills about to leave and stories worth reading all become
lines you can tick off. The top of the page is a sky that follows the real time of day, with a cloud for
each thing left to do. Ticking something off clears its cloud; anything late rains.

It runs as a Claude artifact, which is what gives it Gmail, private storage, Claude and speech.

| Section | What it does |
|---|---|
| Today | The list, a written or spoken briefing, and suggestions from email and bills. Understands "ring the dentist tomorrow at 3pm" and "put the bins out every Thursday". |
| Inbox | The last two weeks of Gmail, sorted into needs you, good to know and can go. Pulls to-dos out of an email, drafts a reply into Gmail drafts, archives with undo. It never sends. |
| Money | Reads CSV statements from most UK banks. Spending against last month, categories, regular payments and when they next leave. Can also list bills found in email. |
| News | Four recent stories on each topic you choose, found by web search, with links. |

## Files

- `index.html`, `app.css`, `app.js`: the page
- `logic.js`: dates, task wording, statements and sky times, with no page or network access
- `sky.js`: the scenery and the clouds

## Tests

    node --test clear-skies/test/*.test.js     # logic
    node clear-skies/test/app.e2e.js           # the whole page in a browser (needs Playwright)

The browser test uses `test/fake-claude.js` in place of Claude, Gmail and storage. Everyone in it is invented.

## Publishing

Publish `index.html`, `app.css`, `logic.js`, `sky.js` and `app.js` together. The artifact declares:

    ui: { claims: "all" }, user: {}, db: {}, tts: {}, sample: { webSearch: true },
    mcp: Gmail with search_threads, get_thread, label_thread, unlabel_thread, create_draft
