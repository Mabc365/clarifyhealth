import { supabase } from '@/lib/supabase';

const AI_FUNCTIONS = new Set([
  'jargon-translate', 'wellness-plan', 'tts-speak', 'eli5-rewrite',
  'transcribe-audio', 'analyze-visit',
]);

export type AiInvokeError = { message: string; status?: number };

export async function aiInvoke<T = any>(
  name: string,
  { body }: { body?: any; headers?: Record<string, string> } = {},
): Promise<{ data: T | null; error: AiInvokeError | null }> {
  if (!AI_FUNCTIONS.has(name)) return { data: null, error: { message: 'This AI feature is unavailable.', status: 404 } };
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) return { data: null, error: { message: 'LOGIN_REQUIRED', status: 401 } };
  const medical = name === 'analyze-visit' || name === 'transcribe-audio';
  const payload = medical
    ? { ...body, mode: name === 'transcribe-audio' ? 'audio' : body?.pdfBase64 ? 'pdf' : 'text' }
    : { ...body, feature: name };
  try {
    const res = await fetch(medical ? '/api/medical' : '/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      cache: 'no-store',
      redirect: 'error',
    });
    if (!res.ok) {
      let message = 'Unable to complete AI request.';
      try {
        const result = await res.json();
        if (result?.error === 'LOGIN_REQUIRED' || result?.error === 'LIMIT_REACHED') message = result.error;
      } catch { /* Keep generic message. */ }
      return { data: null, error: { message, status: res.status } };
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (name === 'tts-speak' && contentType.includes('audio/')) return { data: (await res.blob()) as unknown as T, error: null };
    if (contentType.includes('application/json')) return { data: (await res.json()) as T, error: null };
    return { data: null, error: { message: 'Unexpected AI response.' } };
  } catch {
    return { data: null, error: { message: 'Unable to complete AI request. Please try again.' } };
  }
}
