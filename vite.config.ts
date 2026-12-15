import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Amplify provides these two values at build time. Both are safe to ship to browsers:
// the publishable key only grants what row-level security allows.
const inline = (name: string) => JSON.stringify(process.env[name] ?? "");

export default defineConfig({
  plugins: [react()],
  define: {
    "import.meta.env.AMPLIFY_BACKEND_URL": inline("AMPLIFY_BACKEND_URL"),
    "import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY": inline("AMPLIFY_BACKEND_PUBLISHABLE_KEY"),
  },
});
