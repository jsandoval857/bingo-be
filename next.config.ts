import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Rewrite para Socket.IO
  async rewrites() {
    return [
      {
        source: '/api/socket_io',
        destination: '/api/socket',
      },
    ];
  },

  // Solo si necesitas webpack config (opcional)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
      };
    }
    return config;
  },
};

export default nextConfig;