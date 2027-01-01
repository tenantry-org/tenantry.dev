import { publishedSince } from '@/lib/docs-versions';

// From Tenantry Pro's guides (tenant migrations, tenant lifecycle, Hangfire, audit logging), shortened to the outcome,
// an example and a limitation; each sample uses the API of the Pro release the site shows.
export interface Workflow {
  title: string;
  text: string;
  caption: string;
  code: string;
  /** What running it prints, and the release it was run with. */
  output?: { caption: string; text: string };
  link: { label: string; href: string };
}

// A run of samples/Tenantry.Pro.Samples.DatabasePerTenantSqlServer, with four tenants and a table already in the third's
// database, as logged on 1 January 2027: without the log categories, the lines listing each tenant's pending migration,
// or the exception's stack trace.
const MIGRATE_TENANTS = {
  caption: 'migrate-tenants in Tenantry Pro 0.8, with one of four databases failing (shortened)',
  text: `info: applying migrations for 4 tenant(s)
info: AppDbContext migrated for tenant 'acme' in 675ms
      (1 migration(s) applied)
info: AppDbContext migrated for tenant 'globex' in 220ms
      (1 migration(s) applied)
fail: applying the migrations of AppDbContext failed for
      tenant 'initech' (database 'myapp_initech')
      SqlException: There is already an object named
      'Orders' in the database.
info: AppDbContext migrated for tenant 'umbrella' in 217ms
      (1 migration(s) applied)
warn: migration run complete: 3 of 4 database(s) or
      schema(s) migrated, 1 failed

$ echo $?
1`,
};

export const WORKFLOWS: Workflow[] = [
  {
    title: 'Keep every tenant database migrated',
    text: `Run migrate-tenants as a deployment step to apply pending migrations to every tenant database or schema. It tries every one, unless --max-failures or a stop signal ends the run early, and exits non-zero unless every one migrated, which stops the release. Run one at a time: two runs from overlapping deployments race${
      // Pro 0.8.0 does not support EF Core 8.
      publishedSince('pro', 'v0.8.0')
        ? ''
        : ', and with EF Core 8 on MySQL a race inside a larger migration can leave it half applied'
    }.`,
    caption: 'Program.cs',
    code: `await using var app = builder.Build();

// dotnet run -- migrate-tenants
// The exit code is not 0 unless every database migrated.
if (await app.RunTenantMigrationsIfRequestedAsync(args)
    is { } exitCode) return exitCode;

// Tenantry Core: makes the tenant current for the request
app.UseTenantry();
await app.RunAsync();
return 0;`,
    output: MIGRATE_TENANTS,
    link: { label: 'Tenant migrations', href: '/docs/pro/migration-orchestration' },
  },
  {
    title: 'Onboard and offboard tenants',
    text: 'One call creates a tenant’s database or schema, migrates it and runs your own steps, such as seeding its data. Offboarding refuses a tenant that is still active and runs your export steps first. Then, with the step registered, it drops the tenant’s database or schema or, in a shared database, deletes its rows from the tenant-owned tables in one transaction per context. A failed run is retried by running it again, so your steps must be safe to repeat.',
    caption: 'TenantOnboarding.cs',
    code: `tenant.UsePro(pro => pro
    .AddProvisioningStep<SeedInitialData>()    // 3. your step
    .AddDatabaseProvisioning<AppDbContext>()   // 1. creates it
    .AddMigrations<AppDbContext>());           // 2. migrates it

${
  publishedSince('pro', 'v0.8.0')
    ? `// Once every step has succeeded, activates the tenant and
// invalidates its cached copy:
var result = await provisioner.ProvisionAsync(descriptor,
    token => tenants.ActivateAsync(descriptor.TenantId, token),
    ct);`
    : `var result = await provisioner.ProvisionAsync(descriptor, ct);
if (result.Succeeded)
    await tenants.ActivateAsync(descriptor.TenantId, ct);`
}`,
    link: { label: 'Tenant lifecycle', href: '/docs/pro/tenant-lifecycle' },
  },
  {
    title: 'Run background work as the tenant',
    text: 'Hangfire and Quartz.NET jobs and MassTransit and Rebus messages run as the tenant they were created for, with the DbContext isolated as in a request, and recurring jobs can run once for each tenant. By default, work whose tenant no longer exists or is suspended fails without running. Work created with no tenant current carries none, and by default runs without one and logs a warning.',
    caption: 'Program.cs',
    code: `tenant.UsePro(pro => pro.AddHangfirePropagation());

builder.Services.AddHangfire((sp, config) => config
    .UseSqlServerStorage(connectionString)
    .UseTenantry(sp));

// Runs as the current tenant, or as the one you name:
jobs.WithTenant(tenantId)
    .Enqueue<ReportJob>(job => job.Execute());`,
    link: { label: 'Background jobs', href: '/docs/pro/background-jobs' },
  },
  {
    title: 'Audit each tenant’s changes',
    text: 'Pro records each insert, update and delete that SaveChanges writes through a context with UseTenantry(), with the tenant, the table and primary key, the old and new values and the time. Your IAuditContextProvider names the user and your IAuditStore keeps the entries; by default they go to the log. ExecuteUpdate, ExecuteDelete and raw SQL are not recorded.',
    caption: 'Program.cs',
    code: `tenant.UsePro(pro => pro.AddAuditLogging(opts =>
    opts.ExcludeProperty<User>(user => user.PasswordHash)));

// Who made the change:
builder.Services.AddSingleton<IAuditContextProvider,
    HttpAuditContextProvider>();
// Where entries go:
builder.Services.AddScoped<IAuditStore, AuditTableStore>();`,
    link: { label: 'Audit logging', href: '/docs/pro/audit-logging' },
  },
];
