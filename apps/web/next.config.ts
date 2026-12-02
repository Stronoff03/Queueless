import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@queueless/shared', '@queueless/api-client', '@queueless/design-tokens'],
  images: { unoptimized: true },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js'],
      '.mjs': ['.mts', '.mjs'],
      '.cjs': ['.cts', '.cjs'],
    };
    return config;
  },
};

export default nextConfig;
