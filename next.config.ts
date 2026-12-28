import type { NextConfig } from "next";

// The site is plain static files; the browser gets prices straight from Coinbase.
const config: NextConfig = { output: "export" };

export default config;
