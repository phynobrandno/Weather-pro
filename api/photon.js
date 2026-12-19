
export default async function handler(req, res) {
  // Allow GET requests only
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  const query = req.query.q;

  // Validate search query
  if (!query || typeof query !== "string" || query.trim().length < 2) {
    return res.status(400).json({
      error: "Please provide a valid location search.",
    });
  }

  try {
    const params = new URLSearchParams({
      q: query.trim(),
      limit: "20",
      lang: "en",
    });

    const photonUrl = `https://photon.komoot.io/api/?${params.toString()}`;

    // Server-to-server request: browser CORS restrictions do not apply.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    let response;

    try {
      response = await fetch(photonUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "WorldwideWeatherApp/1.0",
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return res.status(502).json({
        error: "Location search provider is temporarily unavailable.",
      });
    }

    const data = await response.json();

    // Cache successful results briefly
    res.setHeader(
      "Cache-Control",
      "s-maxage=300, stale-while-revalidate=600"
    );

    return res.status(200).json(data);
  } catch (error) {
    console.error("Photon API error:", error);

    return res.status(502).json({
      error:
        error.name === "AbortError"
          ? "Location search timed out. Please try again."
          : "Unable to retrieve location results.",
    });
  }
}
