# Vercel and Render deployment

This setup hosts the browser frontend on Vercel, the API on Render's free
web-service plan, and uses a separately provisioned PostgreSQL database. It
does not deploy the Electron desktop app; the desktop app can keep using its
local PostgreSQL database.

## Before using real pharmacy data

The API's `/api/sync` and `/api/v1/sync` routes currently rely on a caller-
provided device ID and do not require a user JWT. Do not expose real pharmacy,
customer, or patient data to this deployment until device authorization and
the sync endpoints have been reviewed and secured.

The Render Blueprint uses the free web-service plan and does not create a
database. Render's free web service spins down after 15 minutes without traffic
and can take about a minute to wake up. Use a PostgreSQL provider's free tier
for testing and review that provider's limits, backup policy, and data
retention before relying on it. Render's own free PostgreSQL databases expire
after 30 days, so this guide does not create one.

## Deploy

1. Connect this GitHub repository to Vercel and use the repository root as the
   project root. `vercel.json` configures the Yarn workspace build and static
   output directory. Note the production Vercel origin, such as
   `https://your-project.vercel.app`.
2. Create a PostgreSQL database with a provider that offers a free tier, and
   copy its connection string. Use a provider/database suitable for testing;
   do not use real pharmacy or patient data without appropriate security,
   backups, and compliance checks.
3. In Render, create a Blueprint from this repository's `render.yaml`. Set
   `CORS_ORIGIN` to the exact Vercel production origin (no trailing slash),
   and provide the database connection string for `DATABASE_URL` when prompted.
   Render generates `JWT_SECRET`. Confirm the API service is set to the Free
   plan before applying.
4. After the Render API service is deployed, copy its HTTPS URL, such as
   `https://pharmacy-pms-api.onrender.com`.
5. In Vercel project settings, add `VITE_API_URL` with that API URL (without
   `/api`) for the Production environment, then redeploy. The frontend client
   appends `/api` automatically. Set this variable for Preview deployments too
   if you want previews to use the same API.
6. In Render, update `CORS_ORIGIN` if the production Vercel domain changes.
   The backend currently accepts one CORS origin.
7. To configure Electron desktop clients to sync with this API, set
   `SYNC_SERVER_URL` in the environment inherited by the desktop process to the
   Render API URL (without `/api`). Without it, desktop sync defaults to
   `http://localhost:3001`.

The API runs Prisma's production migrations with `prisma migrate deploy`
before each deployment. Do not run development migrations against the hosted
database.

## Local frontend development

With `VITE_API_URL` unset, the frontend continues to use
`http://localhost:3001/api`.
