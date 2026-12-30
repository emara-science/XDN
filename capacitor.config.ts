import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.xdn.alliance",
  appName: "XDN Alliance",
  webDir: "dist",
  android: { allowMixedContent: false },
  server: { androidScheme: "https" },
};

export default config;
