// Publika databasparametrar, hämtade vid anropstillfället.
//
// VARFÖR DETTA FINNS (17 dec 2026): bygget ska inte behöva ha de publika
// variablerna satta innan next build körs. Annars är en sajts "fungerar eller
// inte" beroende av VAD man satte i Vercel och NÄR man satte det — och det
// är samma felform som "rad finns ≠ data är intakt".
//
// FACIT: anon-nyckeln är offentlig by design. Den skyddar ingenting — RLS gör
// det. Utan RLS skulle varje besökare kunna skriva fritt, och med RLS kan
// ingen skriva för någon annan än sin egen session.

export default async function handler(req, res) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return res.status(503).json({
      error: 'databasen är inte konfigurerad — sätt SUPABASE_URL (eller NEXT_PUBLIC_SUPABASE_URL) och SUPABASE_ANON_KEY i Vercels env',
    });
  }
  res.status(200).json({ url: url.replace(/\/+$/, ''), anon });
}
