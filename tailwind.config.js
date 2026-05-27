/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  prefix: "tw-", // keep your prefix
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
