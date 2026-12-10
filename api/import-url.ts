import type { VercelRequest, VercelResponse } from "@vercel/node";

interface Ingredient {
  id: string;
  name: string;
  quantity: string;
  unit: string;
}

interface RecipeStep {
  id: string;
  lane: number;
  startMinutes: number;
  durationMinutes: number;
  title: string;
  instructions: string;
}

interface Recipe {
  id: string;
  title: string;
  sourceUrl: string | null;
  servings: string;
  laneCount: number;
  isFavourite: boolean;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  createdAt: string;
  updatedAt: string;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseIsoDurationToMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = value
    .trim()
    .match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return null;
  const [, days, hours, minutes, seconds] = match;
  const totalMinutes =
    Number(days ?? 0) * 24 * 60 +
    Number(hours ?? 0) * 60 +
    Number(minutes ?? 0) +
    Number(seconds ?? 0) / 60;
  if (totalMinutes <= 0) return null;
  return Math.round(totalMinutes);
}

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findRecipeNode(json: unknown): any {
  if (!json) return null;
  if (Array.isArray(json)) {
    for (const entry of json) {
      const found = findRecipeNode(entry);
      if (found) return found;
    }
    return null;
  }
  if (typeof json !== "object") return null;
  const node = json as Record<string, unknown>;
  const type = node["@type"];
  const typeMatches = (t: unknown) =>
    typeof t === "string"
      ? t.toLowerCase() === "recipe"
      : Array.isArray(t) && t.some((x) => typeof x === "string" && x.toLowerCase() === "recipe");
  if (typeMatches(type)) return node;
  if (Array.isArray(node["@graph"])) {
    const found = findRecipeNode(node["@graph"]);
    if (found) return found;
  }
  return null;
}

function normalizeIngredients(raw: unknown): Ingredient[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((line) => {
      const cleaned = stripHtml(line);
      const match = cleaned.match(
        /^([\d.\/\s]+)?\s*([a-zA-Z]+)?\s*(.*)$/
      );
      const quantity = match?.[1]?.trim() ?? "";
      const possibleUnit = match?.[2]?.trim() ?? "";
      const knownUnits = [
        "g", "kg", "ml", "l", "tsp", "tbsp", "cup", "cups", "oz", "lb",
        "cloves", "clove", "pinch", "handful", "cans", "can", "slices", "slice",
      ];
      const isUnit = knownUnits.includes(possibleUnit.toLowerCase());
      return {
        id: generateId("ingredient"),
        name: isUnit ? match?.[3]?.trim() ?? cleaned : cleaned.replace(quantity, "").trim(),
        quantity,
        unit: isUnit ? possibleUnit : "",
      };
    })
    .filter((ingredient) => ingredient.name.length > 0);
}

function normalizeInstructions(raw: unknown): { title: string; instructions: string }[] {
  if (!raw) return [];
  const flatten = (node: unknown): { title: string; instructions: string }[] => {
    if (typeof node === "string") {
      const text = stripHtml(node);
      if (!text) return [];
      const [firstSentence, ...rest] = text.split(/(?<=[.!?])\s+/);
      return [{
        title: (firstSentence || text).slice(0, 60),
        instructions: text,
      }];
    }
    if (Array.isArray(node)) {
      return node.flatMap(flatten);
    }
    if (node && typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if (obj["@type"] === "HowToSection" && Array.isArray(obj.itemListElement)) {
        return flatten(obj.itemListElement);
      }
      if (typeof obj.text === "string") {
        const text = stripHtml(obj.text);
        const name = typeof obj.name === "string" ? stripHtml(obj.name) : null;
        return [{
          title: (name || text).slice(0, 60),
          instructions: text,
        }];
      }
      if (typeof obj.name === "string") {
        return [{ title: stripHtml(obj.name).slice(0, 60), instructions: stripHtml(obj.name) }];
      }
    }
    return [];
  };
  return flatten(raw);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { url } = (req.body ?? {}) as { url?: string };
  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "A recipe URL is required." });
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    res.status(400).json({ error: "That doesn't look like a valid URL." });
    return;
  }

  // Normalize the URL before fetching it. A link copied from a site's own
  // "share" button (as opposed to typed/pasted from the address bar) often
  // carries tracking query parameters (utm_source, ref, clickid, ...) and
  // sometimes a trailing slash alongside them - stripping only the slash
  // left the tracking params in place, which is the more likely reason a
  // shared allrecipes.com link was still getting rejected even once the
  // slash itself was removed.
  if (parsedUrl.pathname.length > 1 && parsedUrl.pathname.endsWith("/")) {
    parsedUrl.pathname = parsedUrl.pathname.replace(/\/+$/, "");
  }
  parsedUrl.search = "";
  parsedUrl.hash = "";

  try {
    // Some sites' bot-protection appears to block intermittently rather
    // than consistently (an immediate retry of the exact same request can
    // succeed where the first one got a 403/429/5xx) - so retry a couple of
    // times with a short pause before giving up, rather than failing on
    // the first bad response.
    const MAX_ATTEMPTS = 2;
    let response: Response | null = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      response = await fetch(parsedUrl.toString(), {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; RecipeTempoBot/1.0; +https://recipetempo.app)",
          Accept: "text/html",
        },
        redirect: "follow",
      });
      if (response.ok || attempt === MAX_ATTEMPTS) break;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }

    if (!response || !response.ok) {
      res.status(200).json({
        error: `The site responded with status ${response?.status ?? "unknown"}.`,
      });
      return;
    }

    const html = await response.text();
    const scriptMatches = [
      ...html.matchAll(
        /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
      ),
    ];

    let recipeNode: any = null;
    for (const match of scriptMatches) {
      try {
        const json = JSON.parse(match[1].trim());
        const found = findRecipeNode(json);
        if (found) {
          recipeNode = found;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!recipeNode) {
      res.status(200).json({
        error: "Couldn't find recipe data on that page. Some sites hide it in a format we don't support yet.",
      });
      return;
    }

    const title: string =
      typeof recipeNode.name === "string" ? stripHtml(recipeNode.name) : "Imported recipe";

    const ingredients = normalizeIngredients(recipeNode.recipeIngredient);
    const stepInfos = normalizeInstructions(recipeNode.recipeInstructions);

    const totalMinutes =
      parseIsoDurationToMinutes(recipeNode.totalTime) ??
      (parseIsoDurationToMinutes(recipeNode.prepTime) ?? 0) +
        (parseIsoDurationToMinutes(recipeNode.cookTime) ?? 0) ??
      stepInfos.length * 5;

    const perStepMinutes = stepInfos.length > 0
      ? Math.max(1, Math.round((totalMinutes || stepInfos.length * 5) / stepInfos.length))
      : 5;

    let cursor = 0;
    const steps: RecipeStep[] = stepInfos.map((info, index) => {
      const lane = index % 2;
      const step: RecipeStep = {
        id: generateId("step"),
        lane,
        startMinutes: cursor,
        durationMinutes: perStepMinutes,
        title: info.title,
        instructions: info.instructions,
      };
      if (lane === 1) {
        cursor += perStepMinutes;
      }
      return step;
    });

    const servingsRaw = recipeNode.recipeYield;
    const servings = Array.isArray(servingsRaw)
      ? String(servingsRaw[0] ?? "")
      : servingsRaw != null
        ? String(servingsRaw)
        : "";

    const now = new Date().toISOString();
    const recipe: Recipe = {
      id: generateId("recipe"),
      title,
      sourceUrl: parsedUrl.toString(),
      servings,
      laneCount: 2,
      isFavourite: false,
      ingredients,
      steps,
      createdAt: now,
      updatedAt: now,
    };

    res.status(200).json({ recipe });
  } catch (error) {
    res.status(200).json({
      error:
        error instanceof Error
          ? `Couldn't fetch that page: ${error.message}`
          : "Couldn't fetch that page.",
    });
  }
}
