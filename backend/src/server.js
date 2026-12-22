import createApp from "./app.js";
import config from "./config/env.js";
import createAuthModule from "./modules/auth/index.js";
import createParentProfileModule from "./modules/parents/index.js";
import createTutorProfileModule from "./modules/tutors/index.js";

import {
  connectDatabase,
  disconnectDatabase,
  isDatabaseConnected,
} from "./config/database.js";

import { createServerLifecycle } from "./serverLifecycle.js";
const readinessState = {
  isShuttingDown: false,
};
const authModule = createAuthModule({
  config: {
    jwtAccessSecret: config.auth.accessTokenSecret,
    jwtAccessExpiresIn: config.auth.accessTokenExpiresIn,
    refreshTokenExpiresIn: config.auth.refreshTokenExpiresIn,
    passwordPolicy: config.auth.passwordPolicy,
    mobileRefreshTokenInResponse: config.auth.mobileRefreshTokenInResponse,
    passwordChangeSessionScope: config.auth.passwordChangeSessionScope,
    dashboardOrigin: config.cors.adminDashboardOrigin,
    refreshCookieSameSite: config.auth.refreshCookieSameSite,
    refreshCookieSecure: config.auth.refreshCookieSecure,
    rateLimits: config.auth.rateLimits,
  },
});
const parentProfileModule = createParentProfileModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
});
const tutorProfileModule = createTutorProfileModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
});
const app = createApp({
  isDatabaseConnected,
  readinessState,
  authModule,
  parentProfileRoutes: parentProfileModule.routes,
  tutorProfileRoutes: tutorProfileModule.routes,
  tutorModule: tutorProfileModule,
  adminDashboardOrigin: config.cors.adminDashboardOrigin,
  trustProxyHops: config.trustProxyHops,
});

const serverLifecycle = createServerLifecycle({
  app,
  port: config.port,
  nodeEnv: config.nodeEnv,
  connectDatabase,
  disconnectDatabase,
  httpDrainTimeoutMs: config.httpDrainTimeoutMs,
  shutdownTimeoutMs: config.shutdownTimeoutMs,
  readinessState,
});

// Register shutdown handlers before starting the server.
serverLifecycle.registerShutdownHandlers();

// Start the application.
serverLifecycle.start();
