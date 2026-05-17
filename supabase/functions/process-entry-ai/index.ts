import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type JournalAnalysis = {
  summary: string;
  suggested_tags: string[];
  detected_mood: string;
};

const entrySelect =
  'id,title,content_markdown,mood,tags,created_at,updated_at,ai_summary,ai_tags,detected_mood,ai_status,ai_error,ai_processed_at,exclude_from_ai';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });

const getResponseText = (response: Record<string, unknown>) => {
  if (typeof response.output_text === 'string') return response.output_text;

  const output = Array.isArray(response.output) ? response.output : [];
  for (const item of output) {
    if (!item || typeof item !== 'object') continue;
    const content = Array.isArray((item as { content?: unknown }).content)
      ? (item as { content: unknown[] }).content
      : [];

    for (const part of content) {
      if (!part || typeof part !== 'object') continue;
      const text = (part as { text?: unknown }).text;
      if (typeof text === 'string') return text;
    }
  }

  return '';
};

const extractJson = (value: string): JournalAnalysis => {
  const trimmed = value.trim();
  const jsonText = trimmed.startsWith('{')
    ? trimmed
    : trimmed.slice(trimmed.indexOf('{'), trimmed.lastIndexOf('}') + 1);
  const parsed = JSON.parse(jsonText) as Partial<JournalAnalysis>;

  return {
    summary: String(parsed.summary ?? '').trim(),
    suggested_tags: Array.isArray(parsed.suggested_tags)
      ? parsed.suggested_tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 8)
      : [],
    detected_mood: String(parsed.detected_mood ?? '').trim(),
  };
};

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
  const analysisModel = Deno.env.get('OPENAI_ANALYSIS_MODEL') ?? 'gpt-4.1-mini';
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

  let entryId = '';

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return jsonResponse({ error: 'A signed-in user is required.' }, 401);
    }

    const body = (await request.json()) as { entry_id?: string };
    entryId = body.entry_id ?? '';

    if (!entryId) {
      return jsonResponse({ error: 'entry_id is required.' }, 400);
    }

    const { data: entry, error: entryError } = await supabase
      .from('journal_entries')
      .select('id,title,content_markdown,mood,tags,exclude_from_ai')
      .eq('id', entryId)
      .single();

    if (entryError || !entry) {
      return jsonResponse({ error: 'Entry not found.' }, 404);
    }

    if (entry.exclude_from_ai) {
      return jsonResponse({ error: 'This entry is excluded from AI processing.' }, 409);
    }

    await supabase
      .from('journal_entries')
      .update({ ai_status: 'processing', ai_error: null })
      .eq('id', entryId);

    const analysisResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: analysisModel,
        input: [
          {
            role: 'system',
            content:
              'You analyze private journal entries. Return concise, non-judgmental JSON only. Do not diagnose, moralize, or add facts not in the entry.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              title: entry.title,
              mood: entry.mood,
              tags: entry.tags,
              content_markdown: entry.content_markdown,
              required_shape: {
                summary: '2-4 sentence summary',
                suggested_tags: ['lowercase', 'short', 'searchable'],
                detected_mood: 'short mood phrase',
              },
            }),
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'journal_analysis',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['summary', 'suggested_tags', 'detected_mood'],
              properties: {
                summary: { type: 'string' },
                suggested_tags: {
                  type: 'array',
                  maxItems: 8,
                  items: { type: 'string' },
                },
                detected_mood: { type: 'string' },
              },
            },
          },
        },
      }),
    });

    if (!analysisResponse.ok) {
      throw new Error(`OpenAI analysis request failed: ${await analysisResponse.text()}`);
    }

    const analysisPayload = (await analysisResponse.json()) as Record<string, unknown>;
    const analysis = extractJson(getResponseText(analysisPayload));
    const combinedTags = Array.from(
      new Set([...(entry.tags ?? []), ...analysis.suggested_tags].map((tag) => tag.toLowerCase())),
    ).slice(0, 12);

    const embeddingInput = [
      entry.title,
      entry.content_markdown,
      analysis.summary,
      combinedTags.join(', '),
      analysis.detected_mood,
    ]
      .filter(Boolean)
      .join('\n\n');

    const embeddingResponse = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: embeddingModel,
        input: embeddingInput,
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

    const { data: updatedEntry, error: updateError } = await supabase
      .from('journal_entries')
      .update({
        ai_summary: analysis.summary,
        ai_tags: combinedTags,
        detected_mood: analysis.detected_mood,
        ai_status: 'complete',
        ai_error: null,
        ai_processed_at: new Date().toISOString(),
        embedding,
      })
      .eq('id', entryId)
      .select(entrySelect)
      .single();

    if (updateError || !updatedEntry) {
      throw new Error(updateError?.message ?? 'Unable to update AI analysis.');
    }

    return jsonResponse({ entry: updatedEntry });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI analysis failed.';

    if (entryId) {
      await supabase
        .from('journal_entries')
        .update({ ai_status: 'failed', ai_error: message })
        .eq('id', entryId);
    }

    return jsonResponse({ error: message }, 500);
  }
});
