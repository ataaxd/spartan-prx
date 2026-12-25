import "./globals.css";

export const metadata = {
  title: "PR.SOCIAL WebKey",
  description: "Panel pengelolaan lisensi WebKey PR.SOCIAL",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
