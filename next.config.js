/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // NOTE: tighten connect-src / script-src before going live; this is a
  // conservative starting point, not a final CSP.
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "img-src 'self' data: blob: https:",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Native / optional-dependency packages must NOT be bundled by webpack.
    // Bundling `ws` breaks its guarded require("bufferutil") and every DB
    // query then dies with "TypeError: t.mask is not a function".
    serverComponentsExternalPackages: ["argon2", "ws", "bufferutil", "utf-8-validate"],
    // argon2 loads its prebuilt .node binary dynamically via node-gyp-build, which
    // Next's static file tracing can't see — without this the serverless function
    // ships without the binary ("No native build was found ... argon2").
    outputFileTracingIncludes: {
      "/": ["./node_modules/argon2/**/*", "./node_modules/node-gyp-build/**/*"],
      "/*": ["./node_modules/argon2/**/*", "./node_modules/node-gyp-build/**/*"],
      "/**/*": ["./node_modules/argon2/**/*", "./node_modules/node-gyp-build/**/*"],
    },
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      // ws's optional native accelerators: leave as runtime requires (ws falls
      // back to pure JS when they're absent).
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean)),
        { bufferutil: "commonjs bufferutil", "utf-8-validate": "commonjs utf-8-validate" },
      ];
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

module.exports = nextConfig;
