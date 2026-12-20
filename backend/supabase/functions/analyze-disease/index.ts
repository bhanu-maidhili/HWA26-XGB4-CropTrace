// Supabase Edge Function: analyze-disease
// Deploy with: supabase functions deploy analyze-disease
// Required secret: supabase secrets set GEMINI_API_KEY=your_google_ai_studio_key

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface AnalyzeRequest {
  crop_id?: string | null;
  land_id?: string | null;
  crop_name?: string;
  land_name?: string;
  image_url?: string;
  image_base64?: string;
  mime_type?: string;
  save_report?: boolean;
}

interface GeminiDiseaseResult {
  detected_crop: string;
  disease_name: string;
  confidence: number;
  severity: 'Healthy' | 'Moderate' | 'Alert';
  prevention_steps: string[];
  treatment_advice: string;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? '';

    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'Supabase environment not configured.' }, 500);
    }
    if (!geminiApiKey) {
      return jsonResponse({ error: 'GEMINI_API_KEY secret is not configured on Edge Function.' }, 500);
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: authHeader ? { Authorization: authHeader } : {} },
    });

    const body = (await req.json()) as AnalyzeRequest;
    const wantsSave = body.save_report === true;
    const { data: userData } = await supabase.auth.getUser();
    if (wantsSave && !userData?.user) {
      return jsonResponse({ error: 'Authentication required to save crop disease reports.' }, 401);
    }

    const fallbackCropHint = (body.crop_name || '').trim();
    let base64Data = body.image_base64?.trim() || '';
    let mimeType = body.mime_type?.trim() || 'image/jpeg';

    if (!base64Data && body.image_url) {
      const parsed = parseDataUrl(body.image_url);
      if (parsed) {
        mimeType = parsed.mimeType;
        base64Data = parsed.base64;
      } else if (/^https?:\/\//i.test(body.image_url)) {
        const imgRes = await fetch(body.image_url);
        if (!imgRes.ok) {
          return jsonResponse({ error: 'Could not download leaf image from storage URL.' }, 400);
        }
        mimeType = imgRes.headers.get('content-type') || 'image/jpeg';
        base64Data = arrayBufferToBase64(await imgRes.arrayBuffer());
      }
    }

    if (!base64Data) {
      return jsonResponse({ error: 'Provide image_url or image_base64 for analysis.' }, 400);
    }

    const prompt = [
      `You are an expert agricultural plant pathologist assisting Indian farmers (Andhra Pradesh).`,
      `First, automatically identify the crop or plant shown in the photo (for example: "Guntur Chilli", "Tomato", "Paddy", "Cotton", "Turmeric", etc.).`,
      `Second, inspect the actual visual symptoms in the image carefully (spots, lesions, discoloration, pests, or healthy green foliage) and diagnose the specific condition accurately — do not guess or default to Cercospora unless those exact visual symptoms are present.`,
      `Return ONLY valid JSON matching this exact schema:`,
      `{"detected_crop": string, "disease_name": string, "confidence": integer 0-100, "severity": "Healthy" | "Moderate" | "Alert", "prevention_steps": string[]}`,
      `Provide 4 to 6 short, numbered, farmer-friendly step-by-step strings in prevention_steps covering both immediate treatment and ongoing prevention (e.g., "1. Remove severely spotted lower leaves away from the field.").`,
    ].join(' ');

    const geminiUrl =
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { mimeType, data: base64Data } },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return jsonResponse({ error: `Gemini vision request failed (${geminiRes.status}): ${errText}` }, 502);
    }

    const geminiJson = await geminiRes.json();
    const parts = (geminiJson?.candidates?.[0]?.content?.parts ?? []) as Array<{
      text?: string;
      thought?: boolean;
    }>;
    const rawText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();

    if (!rawText) {
      return jsonResponse({ error: 'Gemini vision did not return a diagnosis for this image.' }, 502);
    }

    const cleaned = rawText.replace(/```json|```/gi, '').trim();
    let parsedResult: Partial<GeminiDiseaseResult>;
    try {
      parsedResult = JSON.parse(cleaned) as Partial<GeminiDiseaseResult>;
    } catch {
      return jsonResponse({ error: 'Invalid diagnosis format returned by Gemini vision model.' }, 502);
    }

    if (!parsedResult.disease_name) {
      return jsonResponse({ error: 'Gemini vision could not determine a diagnosis from this image.' }, 502);
    }

    const severity: 'Healthy' | 'Moderate' | 'Alert' =
      parsedResult.severity === 'Healthy' || parsedResult.severity === 'Moderate' || parsedResult.severity === 'Alert'
        ? parsedResult.severity
        : 'Moderate';

    const detectedCrop =
      String(parsedResult.detected_crop || fallbackCropHint || 'Detected Crop').trim();

    const rawSteps = Array.isArray(parsedResult.prevention_steps)
      ? parsedResult.prevention_steps.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const fallbackSteps = [
      '1. Inspect lower and upper leaf surfaces across 5–10 plants in the plot.',
      '2. Remove and safely dispose of severely infected leaves away from healthy plants.',
      '3. Avoid overhead watering late in the evening to limit leaf wetness.',
      '4. Consult your local agriculture officer before applying recommended foliar spray.',
    ];
    const preventionSteps = (rawSteps.length > 0 ? rawSteps : fallbackSteps).slice(0, 6);
    const treatmentAdvice = String(
      parsedResult.treatment_advice || preventionSteps.join(' ')
    ).trim();

    const prediction: GeminiDiseaseResult = {
      detected_crop: detectedCrop,
      disease_name: String(parsedResult.disease_name).trim(),
      confidence: Math.min(100, Math.max(0, Math.round(Number(parsedResult.confidence) || 85))),
      severity,
      prevention_steps: preventionSteps,
      treatment_advice: treatmentAdvice,
    };

    let savedReport = null;
    if (body.save_report !== false && userData?.user && body.image_url) {
      const { data: inserted, error: insertErr } = await supabase
        .from('disease_reports')
        .insert({
          farmer_id: userData.user.id,
          crop_id: body.crop_id || null,
          land_id: body.land_id || null,
          crop_name: prediction.detected_crop,
          land_name: body.land_name || '',
          image_url: body.image_url,
          disease_name: prediction.disease_name,
          confidence: prediction.confidence,
          severity: prediction.severity,
          treatment_advice: prediction.treatment_advice,
          resolved: prediction.severity === 'Healthy',
        })
        .select('*')
        .single();

      if (!insertErr) {
        savedReport = inserted;
      }
    }

    return jsonResponse({
      ...prediction,
      report: savedReport,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected analysis error.';
    return jsonResponse({ error: message }, 500);
  }
});
