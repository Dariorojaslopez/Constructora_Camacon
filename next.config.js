/** @type {import('next').NextConfig} */
const nextConfig = {
  // Solo afecta a `next build`. El servidor standalone sigue sirviendo `public/`
  // desde el directorio de trabajo, así que /uploads/... no cambia de ruta.
  output: 'standalone',
  poweredByHeader: false,
};

module.exports = nextConfig;
