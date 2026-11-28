import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Stop `next dev` from rewriting the team's local AGENTS.md.
  agentRules: false,
};

export default nextConfig;
