const { loadEnvConfig } = require('@next/env');
loadEnvConfig(__dirname);

const backendPort = process.env.BACKEND_PORT || '8773';

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/match-engine/:path*',
        destination: `http://localhost:${backendPort}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
