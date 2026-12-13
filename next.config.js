const { loadEnvConfig } = require('@next/env');
loadEnvConfig(__dirname);

const backendPort = process.env.BACKEND_PORT || '8773';

/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    config.resolve.symlinks = false;
    return config;
  },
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
