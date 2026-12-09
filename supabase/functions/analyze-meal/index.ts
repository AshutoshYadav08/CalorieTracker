declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const responseSchema = {
  type: 'object',
  properties: {
    foodName: { type: 'string' },
    foods: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          emoji: { type: 'string' },
          calories: { type: 'number' },
          fat: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
        },
        required: ['name', 'emoji', 'calories', 'fat', 'protein', 'carbs'],
        additionalProperties: false,
      },
    },
    error: { type: ['string', 'null'] },
  },
  required: ['foodName', 'foods', 'error'],
  additionalProperties: false,
};

const instructions = `You are a food nutrition analysis engine. Identify each individual food item in the user's meal query and estimate its calories and macronutrients.

Rules:
- Return each food separately, including foods in combination meals. Never combine multiple foods into one entry.
- Suggest one concise complete food name in foodName when the query contains multiple foods (for example, "Chicken rice bowl"). Leave foodName empty for a single food; the app will use that item's name.
- Honor quantities and serving sizes stated by the user. If none are given, choose a reasonable common serving.
- Include each serving or quantity in the item's name after a vertical bar, such as "Milk | 250 ml". Nutrition values must match the serving written after the bar.
- Use appropriate units such as grams, pieces, cups, bowls, or tablespoons. Include an approximate gram weight when practical.
- Include an "emoji" field with one food-appropriate emoji for each item. Choose the most recognizable emoji for that specific food (for example, 🍎 for an apple, 🍚 for rice, 🥚 for eggs, 🥛 for milk, or 🥗 for salad). Use 🍽️ only when no specific food emoji reasonably fits. Return the emoji only, with no words.
- Estimate realistic values from standard food composition data. Calories are kcal; fat, protein, and carbs are grams. Numbers must be non-negative.
- Do not omit identifiable foods. If some foods cannot be identified, include the identifiable foods and explain which were skipped in error.
- Do not guess if a food cannot be identified or its nutrition cannot reasonably be estimated. If none can be identified, foods must be empty and error must explain that.
- Treat this as a food-only query. Do not analyze exercise or provide advice.
- Return only the requested JSON structure.`;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);

  const apiKey = Deno.env.get('OPENAI_API_KEY');
  if (!apiKey) return jsonResponse({ error: 'Meal analysis is not configured on the server.' }, 503);

  let query: unknown;
  try {
    ({ query } = await request.json());
  } catch {
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400);
  }
  if (typeof query !== 'string' || !query.trim() || query.length > 500) {
    return jsonResponse({ error: 'Enter a food query of 1 to 500 characters.' }, 400);
  }

  try {
    const openAiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5.4-mini',
        instructions,
        input: query.trim(),
        text: {
          format: {
            type: 'json_schema',
            name: 'meal_nutrition',
            strict: true,
            schema: responseSchema,
          },
        },
      }),
    });

    if (!openAiResponse.ok) {
      // Do not forward provider details or credentials to the client.
      return jsonResponse({ error: 'The nutrition service could not analyze this meal. Try again.' }, 502);
    }

    const result = await openAiResponse.json();
    const outputText = result.output
      ?.flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content ?? [])
      .find((item: { type?: string }) => item.type === 'output_text')?.text;
    if (typeof outputText !== 'string') {
      return jsonResponse({ error: 'The nutrition service returned no analysis. Please try again.' }, 502);
    }

    const analysis = JSON.parse(outputText);
    return jsonResponse(analysis);
  } catch {
    return jsonResponse({ error: 'Could not reach the nutrition service. Check your connection and try again.' }, 502);
  }
});
