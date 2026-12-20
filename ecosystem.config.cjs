/**
 * PM2 processes for Quoteasily on the shared VPS (/home/deploy/apps/quoteasily).
 * scripts/deploy.sh runs `pm2 startOrReload` on this file.
 * Ports must match scripts/deploy.sh and deploy/nginx/quoteasily.conf: web 3020, app 3021.
 * App secrets live only in .env.production on the server (never committed).
 */
const fs = require("node:fs");
const { parseEnv } = require("node:util");

const ENV = parseEnv(fs.readFileSync(`${__dirname}/.env.production`, "utf8"));

// The marketing site only needs the contact-form settings from that file. Skip unset ones: pm2 would pass "undefined" as text.
const pick = (...keys) => Object.fromEntries(keys.filter((k) => ENV[k]).map((k) => [k, ENV[k]]));

module.exports = {
  apps: [
    {
      name: "quoteasily-web",
      cwd: `${__dirname}/.next/standalone`,
      script: "server.js",
      env: { ...pick("RESEND_API_KEY", "EMAIL_FROM", "CONTACT_TO_EMAIL"), NODE_ENV: "production", PORT: "3020", HOSTNAME: "127.0.0.1" },
      max_memory_restart: "500M",
      kill_timeout: 5000,
    },
    {
      name: "quoteasily-app",
      cwd: `${__dirname}/apps/app/.next/standalone`,
      script: "server.js",
      node_args: "--max-old-space-size=512",
      env: { ...ENV, NODE_ENV: "production", PORT: "3021", HOSTNAME: "127.0.0.1" },
      max_memory_restart: "700M",
      kill_timeout: 10000,
    },
  ],
};
