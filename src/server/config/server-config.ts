import 'server-only';
import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto';
import { LegalEntity } from '@/constants/legal-entity';
import { SITE_ORIGIN } from '@/constants/site';
import {
  ConfigError,
  deepFreeze,
  type Env,
  type PaddleEnvironment,
  type PublicConfig,
  readPublicConfig,
} from '@/lib/public-config';
import { PRODUCTION_SUPABASE_URL } from '../../../scripts/production-environment.mjs';

/**
 * Tenantry.Pro's embedded licence public key (SubjectPublicKeyInfo, base64). Production licences must be
 * signed with its private half. Every other environment must use a different keypair, so its licences
 * never validate in production.
 */
export const PRODUCTION_LICENCE_PUBLIC_KEY =
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEdSVQSNqR05D60p4aCn6RzJnyGHMz0S2iwuT9Ekf6Z0/q92jpkcoCZRUKQjZ6Od7zCSazkaD5FXJz8YxAKKc/jA==';

/**
 * Production's Supabase project (scripts/production-environment.mjs). A sandbox server must not use it, so a sandbox
 * purchase (free, with test cards) can never write to real customers' records, and a production server must, so a
 * real purchase is never recorded in another database. Each environment has its own services; this makes a
 * misconfiguration fail at startup.
 */
export { PRODUCTION_SUPABASE_URL };

export interface EmailConfig {
  resendApiKey: string;
  /** The no-reply sender. There is no default. */
  from: string;
  /** Where customers' replies go (support); required in production. */
  replyTo: string | null;
}

/** Everything the server is configured with: the public configuration, and the settings only the server has. */
export interface ServerConfig extends PublicConfig {
  /**
   * This environment's own origin, such as https://tenantry.dev, for links in emails and sign-in redirects. Sign-in
   * comes back here, so it completes only for a sign-in started here (its PKCE cookie is this host's).
   */
  siteUrl: string;
  supabase: PublicConfig['supabase'] & { serviceRoleKey: string };
  paddle: PublicConfig['paddle'] & {
    apiKey: string;
    webhookSecret: string;
    /** The product that is Tenantry Pro: a subscription to it entitles to Pro, and to any other product to nothing. */
    proProductId: string;
  };
  /** Signs licences (licence-issuer.ts): in production, the key whose public half Tenantry.Pro embeds. */
  licenceSigningKey: KeyObject;
  /**
   * The gate for issuing licences automatically. Only PROVISIONING_MODE=auto enables it; unset or `manual` records
   * purchases and entitlements, and the package feed follows them, but no licence is issued until the operator does it
   * by hand (each customer who needs one is alerted on). It must be set in production once checkout is on. Which customers can be issued one is decided by the environment, not a list: each has its own Paddle
   * account, database and signing key, checked here.
   */
  provisioning: 'manual' | 'auto';
  /** Null without RESEND_API_KEY (allowed outside production): emails are then logged, not sent. */
  email: EmailConfig | null;
  /** Where operator alerts go. Null (allowed outside production) only logs them. */
  alertEmail: string | null;
  /** The bearer secret Vercel Cron sends to /api/reconcile. */
  cronSecret: string;
  /**
   * The heartbeat monitors' URLs, which a run of /api/jobs (HEARTBEAT_URL_JOBS) and of /api/reconcile
   * (HEARTBEAT_URL_RECONCILE) requests when it succeeds (integrations/heartbeat.ts). Null when unset.
   */
  heartbeats: { jobs: string | null; reconcile: string | null };
  /**
   * The hex SHA-256 of the key the operator's script publishes packages to the feed with (its X-NuGet-ApiKey), or
   * null: publishing with a key is then refused. Only the hash is configured, so the key itself is only with the
   * operator. The release workflow publishes with a GitHub OIDC token instead (feedPublishActors).
   */
  feedPublishKeySha256: string | null;
  /**
   * The GitHub logins whose release runs may publish with a GitHub Actions OIDC token (FEED_PUBLISH_ACTORS, separated
   * by commas): the release managers. Empty when unset: no OIDC token is then accepted.
   */
  feedPublishActors: string[];
}

/**
 * Validates the server's configuration and fails closed: it throws a `ConfigError` listing every problem, so a
 * server with a missing or inconsistent setting stops at startup (src/instrumentation.ts) instead of defaulting to
 * sandbox, recognising no purchase as Pro, writing to another environment's database, signing licences with another
 * environment's key, or linking to another environment's site. Nothing has a default.
 */
export function validateServerConfig(
  env: Env = process.env,
  productionLicencePublicKey: string = PRODUCTION_LICENCE_PUBLIC_KEY,
  legalEntity: Record<string, string> = LegalEntity,
): ServerConfig {
  const problems: string[] = [];
  const value = (name: string) => env[name]?.trim() || undefined;
  const required = (name: string, consequence: string) => {
    const configured = value(name);
    if (!configured) problems.push(`${name} is not set: ${consequence}`);
    return configured ?? '';
  };

  const publicConfig = readPublicConfig(env, problems, legalEntity);
  const { environment } = publicConfig.paddle;
  const production = environment === 'production';

  const siteUrl = siteOrigin(
    required('NEXT_PUBLIC_SITE_URL', "emails and sign-in redirects need this environment's own address"),
    problems,
  );
  const serviceRoleKey = required('SUPABASE_SERVICE_ROLE_KEY', 'webhooks, reconcile and the package feed cannot work');
  const apiKey = required('PADDLE_API_KEY', 'the Paddle API cannot be called');
  const webhookSecret = required('PADDLE_NOTIFICATION_WEBHOOK_SECRET', 'Paddle webhooks cannot be verified');
  const proProductId = required('PADDLE_PRO_PRODUCT_ID', 'no purchase could be recognised as Tenantry Pro');
  if (proProductId && !/^pro_[a-z0-9]+$/.test(proProductId)) {
    problems.push(`PADDLE_PRO_PRODUCT_ID must be a Paddle product id ("pro_…"); it is "${proProductId}"`);
  }
  const cronSecret = required('CRON_SECRET', 'the reconcile job cannot be authorised');

  const heartbeat = (name: string) => {
    const url = value(name);
    if (!url) return null;
    if (!URL.canParse(url) || new URL(url).protocol !== 'https:') {
      // Not printed: the address is all that the monitor asks for.
      problems.push(`${name} must be the https address the heartbeat monitor gives`);
    }
    return url;
  };
  const heartbeats = { jobs: heartbeat('HEARTBEAT_URL_JOBS'), reconcile: heartbeat('HEARTBEAT_URL_RECONCILE') };

  const feedPublishKeySha256 = value('FEED_PUBLISH_KEY_SHA256')?.toLowerCase() ?? null;
  if (feedPublishKeySha256 && !/^[0-9a-f]{64}$/.test(feedPublishKeySha256)) {
    problems.push('FEED_PUBLISH_KEY_SHA256 must be the hex SHA-256 of the feed publish key (64 hex digits)');
  }

  const feedPublishActors = (value('FEED_PUBLISH_ACTORS') ?? '')
    .split(',')
    .map((login) => login.trim())
    .filter(Boolean);
  const notLogins = feedPublishActors.filter((login) => !/^[A-Za-z0-9](?:-?[A-Za-z0-9])*$/.test(login));
  if (notLogins.length > 0) {
    problems.push(
      `FEED_PUBLISH_ACTORS must be GitHub logins separated by commas; these are not: ${notLogins.join(', ')}`,
    );
  }

  const mode = value('PROVISIONING_MODE');
  const provisioning = mode?.toLowerCase() ?? 'manual';
  if (provisioning !== 'manual' && provisioning !== 'auto') {
    problems.push(`PROVISIONING_MODE must be "manual" or "auto", or unset for manual (it is "${mode}")`);
  }
  // Unset means manual, in which a buyer gets no licence key until the operator issues it: a choice to make, not a
  // default to miss, once anyone can buy.
  if (production && publicConfig.checkoutEnabled && !mode) {
    problems.push(
      'PROVISIONING_MODE is not set while checkout is on: set "auto" to issue licence keys automatically, or ' +
        '"manual" to issue each one by hand',
    );
  }

  const licenceSigningKey = signingKey(
    value('LICENCE_SIGNING_PRIVATE_KEY'),
    environment,
    productionLicencePublicKey,
    problems,
  );

  // Email is optional outside production, but never half configured: a sender would otherwise default to production's.
  const resendApiKey = value('RESEND_API_KEY');
  if (production && !resendApiKey) {
    problems.push('RESEND_API_KEY is not set: customers would get no welcome or revocation emails');
  }
  const from =
    production || resendApiKey
      ? required('EMAIL_FROM', 'emails need a sender, and there is no default')
      : value('EMAIL_FROM');
  const replyTo = production
    ? required('EMAIL_REPLY_TO', 'customers replying to an email would reach the no-reply sender')
    : value('EMAIL_REPLY_TO');
  const alertEmail = production
    ? required(
        'ALERT_EMAIL',
        'failures that need the operator, such as a licence that cannot be issued, would go unnoticed',
      )
    : value('ALERT_EMAIL');

  if (environment === 'sandbox') {
    if (sameOrigin(publicConfig.supabase.url, PRODUCTION_SUPABASE_URL)) {
      problems.push(
        "NEXT_PUBLIC_SUPABASE_URL is production's database: sandbox events would write real customers' records",
      );
    }
  }

  // A value that is missing, or a site URL that is not an origin, is reported above and not again here.
  if (production) {
    if (publicConfig.supabase.url && !sameOrigin(publicConfig.supabase.url, PRODUCTION_SUPABASE_URL)) {
      problems.push(
        `NEXT_PUBLIC_SUPABASE_URL must be production's database, ${PRODUCTION_SUPABASE_URL} (it is ` +
          `"${publicConfig.supabase.url}"): real purchases would be recorded in another environment's database`,
      );
    }
    if (siteUrl && siteUrl !== SITE_ORIGIN) {
      problems.push(
        `NEXT_PUBLIC_SITE_URL must be ${SITE_ORIGIN} in production (it is "${siteUrl}"): the package feed, emails ` +
          'and sign-in redirects would send customers to another host',
      );
    }
  }

  if (problems.length > 0 || !licenceSigningKey) throw new ConfigError('server configuration', problems);

  return deepFreeze({
    ...publicConfig,
    siteUrl,
    supabase: { ...publicConfig.supabase, serviceRoleKey },
    paddle: { ...publicConfig.paddle, apiKey, webhookSecret, proProductId },
    licenceSigningKey,
    provisioning: provisioning as ServerConfig['provisioning'],
    email: resendApiKey ? { resendApiKey, from: from ?? '', replyTo: replyTo || null } : null,
    alertEmail: alertEmail || null,
    cronSecret,
    heartbeats,
    feedPublishKeySha256,
    feedPublishActors,
  });
}

let validated: ServerConfig | undefined;

/**
 * The server's configuration, validated from the environment on first use and then kept. instrumentation.ts calls
 * it when a server starts, so a server whose configuration is invalid takes no requests. Server code reads its
 * settings here and nowhere else (eslint.config.mjs); it is never read during the build.
 */
export function serverConfig(): ServerConfig {
  return (validated ??= validateServerConfig());
}

// The origin of the configured site URL, which must be nothing more than an origin.
function siteOrigin(url: string, problems: string[]): string {
  if (!url) return '';

  const parsed = URL.canParse(url) ? new URL(url) : null;
  if (
    !parsed ||
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    problems.push(`NEXT_PUBLIC_SITE_URL must be the site's origin, such as https://tenantry.dev (it is "${url}")`);
    return '';
  }

  return parsed.origin;
}

function signingKey(
  pem: string | undefined,
  environment: PaddleEnvironment | undefined,
  productionLicencePublicKey: string,
  problems: string[],
): KeyObject | undefined {
  if (!pem) {
    problems.push('LICENCE_SIGNING_PRIVATE_KEY is not set: licences cannot be issued');
    return undefined;
  }

  let key: KeyObject;
  let publicKey: string;
  try {
    key = createPrivateKey(pem);
    if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') {
      problems.push('LICENCE_SIGNING_PRIVATE_KEY must be a P-256 EC private key, as Tenantry.Pro verifies ES256');
      return undefined;
    }
    publicKey = createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');
  } catch {
    problems.push('LICENCE_SIGNING_PRIVATE_KEY is not a valid PKCS#8 private key (PEM)');
    return undefined;
  }

  if (environment === 'production' && publicKey !== productionLicencePublicKey) {
    problems.push(
      'LICENCE_SIGNING_PRIVATE_KEY is not the production key: Tenantry.Pro would reject every licence it signs',
    );
  }

  if (environment === 'sandbox' && publicKey === productionLicencePublicKey) {
    problems.push(
      'LICENCE_SIGNING_PRIVATE_KEY is the production key: sandbox needs its own keypair, so sandbox licences never ' +
        'validate in production',
    );
  }

  return key;
}

// Whether a configured URL points at the given origin, whatever its path or trailing slashes.
function sameOrigin(url: string | undefined, origin: string): boolean {
  return url !== undefined && URL.canParse(url) && new URL(url).origin === origin;
}
