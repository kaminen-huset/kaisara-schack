import '../globals.css';

export const metadata = {
  title: 'Kaisara schack',
  description: 'Tre schackbord, ett drag per dag, varje drag i registret.',
};
export default function RootLayout({ children }) {
  return (
    <html lang="sv">
      <body>{children}</body>
    </html>
  );
}
