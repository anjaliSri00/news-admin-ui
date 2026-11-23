/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol:'https',
        hostname: 'news-web-local-bucket.s3.ap-south-1.amazonaws.com'
      }
    ],
  },
};

export default nextConfig;
