import { createAuthClient } from "better-auth/react";

/**
 * Client for the Mahal API's authentication routes.
 * Requests go to /api/auth/* on this origin; Next.js forwards them to the API.
 */
export const authClient = createAuthClient();
