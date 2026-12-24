# Configuration

See [`.env.example`](../.env.example) for the full list of environment variables (Supabase, Paddle, licensing, the
package feed and email). Nothing has a default: each environment sets its own. Server code reads them
through `serverConfig()` (`src/server/config/server-config.ts`), which the server validates when it starts, and the
browser through `publicConfig()` (`src/lib/public-config.ts`): the `NEXT_PUBLIC_` variables it uses, which are
compiled into the build, so the build checks them too and a change needs a redeploy. (`NEXT_PUBLIC_SITE_URL` is read
by the server only.) ESLint keeps `process.env` out of other code.

Two routes run by themselves, with the bearer secret `CRON_SECRET`. Vercel Cron calls `/api/reconcile` once a day
(`vercel.json`), and only on the production deployment. `/api/jobs` runs the jobs that are due, so a payment event that
failed is retried within minutes instead of at the next webhook or daily run: call it every 5 to 10 minutes from an
external scheduler or uptime monitor that can send a header, since Vercel's Hobby plan allows only daily crons (on
Pro, add it to `vercel.json`). The operator is alerted when an event has failed three times, and by the daily run when
one has waited for more than an hour.

Every page is sent with a Content-Security-Policy (`next.config.mjs`, `contentSecurityPolicy`): a page's scripts may
call only the site, the Supabase project and Paddle, scripts load only from the site, Paddle and Turnstile, frames
only from Paddle's checkout and Turnstile, images only from the site, `data:` and `blob:` URLs and Paddle, stylesheets
only from the site and Paddle, and fonts only from the site. A new third-party script, frame, image, stylesheet, font
or API the browser calls must be added there, or the browser blocks it (the console names the directive).

Operational runbooks (setting up each environment, key rotation, reconcile) are maintained privately by the
maintainers.
