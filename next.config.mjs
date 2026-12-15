/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // WASM-filen för Stockfish måste följa med in i serverless-bundlen.
    // Utan detta svarar /api/move med materialvärdering i stället för motor.
    outputFileTracingIncludes: {
      '/api/move': ['./node_modules/lila-stockfish-web/**/*'],
      '/api/state': ['./node_modules/lila-stockfish-web/**/*']
    }
  }
};
export default nextConfig;
