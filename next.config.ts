import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Rendu PDF côté serveur : la bibliothèque reste un module Node, et les polices et le logo sont embarqués.
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: {
    "/espace/missions/[id]/rapport": ["./assets/polices/**", "./public/logo.png"],
    "/espace/missions/[id]/rapport/apercu": ["./assets/polices/**", "./public/logo.png"],
  },
  partialPrefetching: true,
  experimental: {
    // Captures d'audit : 4 Mo au plus, sous le plafond de 4,5 Mo d'une requête Vercel.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
