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

An email that cannot be sent, a customer's or an alert to the operator, is stored (`unsent_emails`), and each run of either
route sends the stored ones again. A customer's is given up on after 24 hours, and the operator is alerted instead. Both
routes answer 500 while any is unsent, and otherwise, when they succeed, request the address of a heartbeat monitor
(`HEARTBEAT_URL_JOBS`, `HEARTBEAT_URL_RECONCILE`). Set both in production, on a service that alerts by something other
than the site's email: one that expects `/api/jobs` within 30 minutes and `/api/reconcile` within 26 hours. It tells the
operator when the scheduler stops, the database cannot be reached, or emails cannot be sent. Vercel only logs a cron
run that fails.

Two things only the operator can do in Paddle:

- **Change a subscription between monthly and annual billing.** From monthly to annual, change it at once, prorated. From
  annual to monthly only when the paid year ends, since an earlier change credits the rest of a year whose releases are
  already vested: set the subscription to cancel when the year ends, and ask the customer to subscribe monthly then.
  Their vested releases and paid time are kept. The operator is alerted if an annual term is credited.
- **Erase a customer.** Their payments must be kept for as long as tax law asks, and the database refuses to delete a
  customer who has any. Change the email on the customer in Paddle, which arrives here as `customer.updated`, and keep the
  rest.

Every page is sent with a Content-Security-Policy (`next.config.mjs`, `contentSecurityPolicy`): a page's scripts may
call only the site, the Supabase project and Paddle, scripts load only from the site, Paddle and Turnstile, frames
only from Paddle's checkout and Turnstile, images only from the site, `data:` and `blob:` URLs and Paddle, stylesheets
only from the site and Paddle, and fonts only from the site. A new third-party script, frame, image, stylesheet, font
or API the browser calls must be added there, or the browser blocks it (the console names the directive).

Operational runbooks (setting up each environment, key rotation, reconcile) are maintained privately by the
maintainers.
