// Vercel Serverless Function — fetches Google News India RSS server-side.
// No CORS issues, no third-party proxy. URL: /api/feed?cat=bollywood
// Runs automatically on Vercel (Node 18+ has global fetch). No build/deps needed.

const QUERIES = {
  trending: 'India trending viral social media today',
  bollywood: 'Bollywood news',
  ott: 'India OTT web series Netflix Prime Video',
  viral: 'India viral video meme internet',
  music: 'India music trending song punjabi bollywood',
  celebs: 'Indian celebrity gossip',
  sports: 'India cricket IPL sports buzz',
};

export default async function handler(req, res) {
  const cat = (req.query.cat || 'trending').toString();
  const q = QUERIES[cat] || QUERIES.trending;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;

  try {
    const upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DesiPulse/1.0)' },
    });
    if (!upstream.ok) throw new Error('upstream ' + upstream.status);
    const xml = await upstream.text();

    // Cache at Vercel's edge for 10 min; serve stale for an hour while revalidating.
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).send(xml);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch feed', detail: String(err) });
  }
}
