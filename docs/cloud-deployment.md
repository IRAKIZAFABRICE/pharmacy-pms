# Vercel and Render deployment

This setup hosts the browser frontend on Vercel and the API plus PostgreSQL on
Render. It does not deploy the Electron desktop app; the desktop app can keep
using its local PostgreSQL database.

## Before using real pharmacy data

The API's `/api/sync` and `/api/v1/sync` routes currently rely on a caller-
provided device ID and do not require a user JWT. Do not expose real pharmacy,
customer, or patient data to this deployment until device authorization and
the sync endpoints have been reviewed and secured.

The Render Blueprint creates paid resources (`0.5c-512mb` web service and
`0.5c-1g` PostgreSQL). The database is configured for internal connections
only. Review the current prices in Render's Blueprint
confirmation screen before applying it. Database backups, access controls, and
applicable data-protection requirements should be confirmed before production
use.

## Deploy

1. Connect this GitHub repository to Vercel and use the repository root as the
   project root. `vercel.json` configures the Yarn workspace build and static
   output directory. Note the production Vercel origin, such as
   `https://your-project.vercel.app`.
2. In Render, create a Blueprint from this repository's `render.yaml`. Set
   `CORS_ORIGIN` to the exact Vercel production origin (no trailing slash).
   Render generates `JWT_SECRET` and supplies the internal PostgreSQL
   connection string. Review the Blueprint's costs and confirm before creating
   resources.
3. After the Render API service is deployed, copy its HTTPS URL, such as
   `https://pharmacy-pms-api.onrender.com`.
4. In Vercel project settings, add `VITE_API_URL` with that API URL (without
   `/api`) for the Production environment, then redeploy. The frontend client
   appends `/api` automatically. Set this variable for Preview deployments too
   if you want previews to use the same API.
5. In Render, update `CORS_ORIGIN` if the production Vercel domain changes.
   The backend currently accepts one CORS origin.
6. To configure Electron desktop clients to sync with this API, set
   `SYNC_SERVER_URL` in the environment inherited by the desktop process to the
   Render API URL (without `/api`). Without it, desktop sync defaults to
   `http://localhost:3001`.

The API runs Prisma's production migrations with `prisma migrate deploy`
before each deployment. Do not run development migrations against the hosted
database.

## Local frontend development

With `VITE_API_URL` unset, the frontend continues to use
`http://localhost:3001/api`.
