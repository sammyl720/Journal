import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });

serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const openAiApiKey = Deno.env.get('OPENAI_API_KEY');
  const embeddingModel = Deno.env.get('OPENAI_EMBEDDING_MODEL') ?? 'text-embedding-3-small';
  const authHeader = request.headers.get('Authorization');

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Supabase environment variables are missing.' }, 500);
  }

  if (!openAiApiKey) {
    return jsonResponse({ error: 'OPENAI_API_KEY is not configured for this Edge Function.' }, 500);
  }

  if (!authHeader) {
    return jsonResponse({ error: 'Authorization is required.' }, 401);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: { Authorization: authHeader },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonResponse({ error: 'A signed-in user is required.' }, 401);
  }

  try {
    const body = (await request.json()) as { query?: string; match_count?: number };
    const query = body.query?.trim() ?? '';
    const matchCount = Math.min(Math.max(body.match_count ?? 10, 1), 20);

    if (!query) {
      return jsonResponse({ error: 'query is required.' }, 400);
    }

    const embeddingResponse = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: embeddingModel,
        input: query,
      }),
    });

    if (!embeddingResponse.ok) {
      throw new Error(`OpenAI embedding request failed: ${await embeddingResponse.text()}`);
    }

    const embeddingPayload = (await embeddingResponse.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };
    const embedding = embeddingPayload.data?.[0]?.embedding;

    if (!embedding) {
      throw new Error('OpenAI embedding response did not include an embedding.');
    }

    const { data: matches, error: searchError } = await supabase.rpc('match_journal_entries', {
      query_embedding: embedding,
      match_count: matchCount,
    });

    if (searchError) {
      throw new Error(searchError.message);
    }

    return jsonResponse({ matches: matches ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Semantic search failed.';
    return jsonResponse({ error: message }, 500);
  }
});
