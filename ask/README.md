# Ask backend

One Vercel function, `api/ask.js`, that answers questions in the Ask panel on
`/galaxy`. It reads the profile the site publishes at
`https://alitleis.dev/ask-context.txt` (built from `src/app/data.ts` and
`src/app/askExtras.md`) and sends it with the question and up to four prior
turns to the configured model.

With `OPENAI_API_KEY` set, the function tries GPT-6 Luna via the Responses API
first. It sets `store: false` on that request. The site's own log still applies.
If OpenAI is unavailable or the key is absent, the function tries Gemini
when `GEMINI_API_KEY` is set. The browser can still search the portfolio if
neither provider answers.

The portfolio allows 100 OpenAI requests per day across all visitors and
server instances. The counter resets at midnight in New York. Each attempt
counts, including follow-ups and failed requests. If the counter is unavailable
or the quota is spent, the function skips OpenAI and tries Gemini. The shared
counter uses the same Upstash credentials as the log, with a separate key per
day. The per-IP limit still applies to both providers.

The OpenAI project uses its organization's API balance. Check
[credit grants](https://platform.openai.com/settings/organization/billing/credit-grants)
before enabling it. Requests can use paid credits once a grant runs out.

It answers questions about Ali and the portfolio only. Anything else gets the
one sentence in `OFF_TOPIC`, which sits next to the rules in `api/ask.js`.

## Deploying

The Vercel project is `alitleis-ask` on the Hobby plan, at
`https://alitleis-ask.vercel.app/api/ask`, the URL `ASK_API` in
`src/app/lib/askApi.ts` points at.

It is deployed from this folder with the Vercel CLI and is not connected to
Git. Site content reaches it through `/ask-context.txt`, so only an edit to
this folder needs a deploy:

```bash
cd ask
npx vercel deploy --prod
```

Keep the [OpenAI project key](https://platform.openai.com/api-keys) and
[Gemini key](https://aistudio.google.com/apikey) in the backend's sensitive
Vercel environment variables. Redeploy the function after a change.

## The log

`api/ask.js` logs every question that reaches a model, with the answer or the
error, the model, the time taken and why any earlier model missed.
`api/visit.js` logs the page views the site sends with `navigator.sendBeacon`.
Both go to an Upstash Redis database on the free plan, connected to this
project through the Vercel Marketplace as `KV_REST_API_URL` and
`KV_REST_API_TOKEN`. Each list keeps its newest 3,000 entries.

Each entry keeps the visitor's IP address, their network (a company or school
shows up by name, a home connection as its ISP, from api.ipapi.is), the city
from Vercel's headers, the device, and an id that ties one browser's views
together.

## Reading the log

The Site screen in Media Pool, Ali's own app on his tailnet, reads the log
straight from Upstash and keeps its notes there too: the `labels` hash of
names for visitors and the `links` hash of named links. Nothing on this site
reads them. `https://alitleis.dev/mediapool` is the way in. It sends a
browser that can reach Media Pool on to it and shows anyone else a lock.

- Whoever opens a named link is called by that link's name, on that visit
  and every later one from the same browser.
- A browser the /mediapool page sends on stops counting. `?notrack` does the
  same anywhere, and `?notrack=off` undoes it.
- Local and preview runs log to `dev:` keys, apart from production.

The tests run offline against a fake Upstash:

```bash
node --test ask/test/*.test.js
```

## Editing what it knows

- Site content comes from `src/app/data.ts`, the same as the page.
- Easter eggs go in `src/app/askExtras.md`. The model mentions them only when
  asked.

Either change reaches the function after the next Pages deploy, within ten
minutes.

## Check it

```bash
curl -s https://alitleis-ask.vercel.app/api/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"What do you do at MIT Lincoln Lab?"}'
```
