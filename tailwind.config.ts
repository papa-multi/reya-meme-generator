import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#101527",
        sky: "#9ad8ff",
        peach: "#ffb89d",
        mint: "#90f5d1",
        night: "#060b17",
      },
      boxShadow: {
        panel: "0 10px 30px rgba(10, 20, 45, 0.18)",
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        rise: "rise 400ms ease-out",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        rise: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
