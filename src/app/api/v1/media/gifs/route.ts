import { requireUser } from "@/lib/auth/require-user";
import { jsonError, jsonSuccess } from "@/lib/errors";

export interface GifResult {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  source: "giphy" | "tenor";
}

/**
 * Server-side GIF & Meme proxy. Keeps provider keys strictly server-side,
 * enforces safe content-rating filtering, and returns an honest unconfigured
 * status when neither GIPHY_API_KEY nor TENOR_API_KEY is set.
 */
export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim().slice(0, 80);

    const giphyKey = process.env.GIPHY_API_KEY;
    const tenorKey = process.env.TENOR_API_KEY;

    if (giphyKey) {
      const endpoint = q
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(q)}&limit=12&rating=g`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=12&rating=g`;
      const res = await fetch(endpoint, { next: { revalidate: 300 } });
      if (!res.ok) {
        return jsonSuccess({ configured: true, provider: "giphy", gifs: [], error: "Provider temporarily unavailable." });
      }
      const json = (await res.json()) as {
        data?: Array<{
          id: string;
          title?: string;
          images?: {
            fixed_width_small?: { url?: string };
            fixed_width?: { url?: string };
          };
        }>;
      };
      const gifs: GifResult[] = (json.data ?? [])
        .map((g) => ({
          id: g.id,
          title: g.title || "GIF",
          previewUrl: g.images?.fixed_width_small?.url || g.images?.fixed_width?.url || "",
          url: g.images?.fixed_width?.url || g.images?.fixed_width_small?.url || "",
          source: "giphy" as const,
        }))
        .filter((g) => g.url);
      return jsonSuccess({ configured: true, provider: "giphy", gifs });
    }

    if (tenorKey) {
      const endpoint = q
        ? `https://tenor.googleapis.com/v2/search?key=${encodeURIComponent(tenorKey)}&q=${encodeURIComponent(q)}&limit=12&contentfilter=high`
        : `https://tenor.googleapis.com/v2/featured?key=${encodeURIComponent(tenorKey)}&limit=12&contentfilter=high`;
      const res = await fetch(endpoint, { next: { revalidate: 300 } });
      if (!res.ok) {
        return jsonSuccess({ configured: true, provider: "tenor", gifs: [], error: "Provider temporarily unavailable." });
      }
      const json = (await res.json()) as {
        results?: Array<{
          id: string;
          content_description?: string;
          media_formats?: {
            tinygif?: { url?: string };
            gif?: { url?: string };
          };
        }>;
      };
      const gifs: GifResult[] = (json.results ?? [])
        .map((g) => ({
          id: g.id,
          title: g.content_description || "GIF",
          previewUrl: g.media_formats?.tinygif?.url || g.media_formats?.gif?.url || "",
          url: g.media_formats?.gif?.url || g.media_formats?.tinygif?.url || "",
          source: "tenor" as const,
        }))
        .filter((g) => g.url);
      return jsonSuccess({ configured: true, provider: "tenor", gifs });
    }

    return jsonSuccess({
      configured: false,
      provider: null,
      gifs: [],
      message:
        "GIF search needs GIPHY_API_KEY or TENOR_API_KEY configured on the server. You can still upload meme images directly using the attachment button.",
    });
  } catch (err) {
    return jsonError(err);
  }
}
