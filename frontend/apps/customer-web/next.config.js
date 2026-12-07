/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@fincore/ui', '@fincore/types', '@fincore/api-client', '@fincore/utils'],
  experimental: {
    optimizePackageImports: ['@fincore/ui'],
  },
};

module.exports = nextConfig;
