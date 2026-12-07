# OpenAI meal macro analysis

Meal analysis runs in the Supabase Edge Function `analyze-meal`. The app calls that function with the signed-in user's Supabase session; the OpenAI key is never included in the Expo bundle.

## Configure the OpenAI key

1. In the OpenAI dashboard, create an API key for the project you want to bill.
2. In Supabase, open **Project Settings → Edge Functions → Secrets**.
3. Add a secret named `OPENAI_API_KEY` and paste the key there. Do not put it in `.env`, an `EXPO_PUBLIC_` variable, or app source.
4. Deploy the function from the project folder using the Supabase CLI:

   ```sh
   npx supabase functions deploy analyze-meal
   ```

The function requires a signed-in Supabase user. In the app, sign in first, then type a meal and press the arrow. The returned food items and portion estimates are saved in the existing per-user, per-day meal data.

For a mobile APK, the `analyze-meal` function must be deployed to the same Supabase project whose URL and anon key are compiled into the build. Add those two `EXPO_PUBLIC_` values to the Expo `preview` environment before creating a development or preview APK.

## Local function development

Use the Supabase CLI to serve functions locally. Set `OPENAI_API_KEY` as a function secret in the local Supabase environment before invoking the function. Keep the secret out of source control and client environment variables.

Nutrition values are estimates. The model may not know exact preparation methods, recipes, or brands unless the query describes them.
