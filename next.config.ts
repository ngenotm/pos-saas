import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const nextConfig: NextConfig = {
  /* config options here */
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: true,
  },
  // Handle trailing slashes consistently
  // trailingSlash: false, // Redirects /path/ to /path
  // OR use: trailingSlash: true, // Redirects /path to /path/
};

export default withNextIntl(nextConfig);
