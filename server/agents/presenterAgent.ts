import type { PresentationStyle } from '../../src/types/news.ts';

function getElevenLabsKey(): string {
  return (process.env.ELEVENLABS_API_KEY || process.env.ELEVEN_LABS_API_KEY || '').trim();
}

function getMissingElevenLabsKeyError(): string {
  if (process.env.VERCEL) {
    return 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured in Vercel Environment Variables. Add it in Vercel Project Settings -> Environment Variables and redeploy.';
  }
  return 'ElevenLabs API key (ELEVENLABS_API_KEY) is not configured in Secrets or .env.';
}

export function hasElevenLabsKey(): boolean {
  return Boolean(getElevenLabsKey());
}

export function selectElevenLabsVoiceForStyle(style: PresentationStyle | string): {
  voiceId: string;
  voiceLabel: string;
  stability: number;
  similarityBoost: number;
} {
  switch (style) {
    case 'Professional':
      return {
        voiceId: 'ErXwobaYiN019PkySvjV', // Antoni
        voiceLabel: 'Antoni',
        stability: 0.62,
        similarityBoost: 0.78,
      };
    case 'Storyteller':
      return {
        voiceId: 'EXAVITQu4vr4xnSDxMaL', // Bella
        voiceLabel: 'Bella',
        stability: 0.45,
        similarityBoost: 0.8,
      };
    case 'Journalistic':
      return {
        voiceId: 'pNInz6obpgDQGcFmaJgB', // Adam
        voiceLabel: 'Adam',
        stability: 0.66,
        similarityBoost: 0.78,
      };
    case 'Short and direct':
      return {
        voiceId: 'VR6AewLTigWG4xSOukaG', // Arnold
        voiceLabel: 'Arnold',
        stability: 0.7,
        similarityBoost: 0.76,
      };
    case 'Friendly and casual':
      return {
        voiceId: 'MF3mGyEYCl7XYWbV9V6O', // Elli
        voiceLabel: 'Elli',
        stability: 0.48,
        similarityBoost: 0.78,
      };
    case 'Conversational':
    default:
      return {
        voiceId: '21m00Tcm4TlvDq8ikWAM', // Rachel
        voiceLabel: 'Rachel',
        stability: 0.52,
        similarityBoost: 0.78,
      };
  }
}

export async function runPresenterSpeechSynthesis(params: {
  text: string;
  presentationStyle: PresentationStyle | string;
  language?: string;
}): Promise<{ audioBase64: string; mimeType: string; engine: 'elevenlabs'; voiceLabel: string }> {
  const cleanText = params.text.trim().slice(0, 2600);
  if (!cleanText) {
    throw new Error('Text is required for ElevenLabs voice synthesis.');
  }

  const elevenLabsKey = getElevenLabsKey();
  if (!elevenLabsKey) {
    throw new Error(getMissingElevenLabsKeyError());
  }

  const voice = selectElevenLabsVoiceForStyle(params.presentationStyle);
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.voiceId)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
        'xi-api-key': elevenLabsKey,
      },
      body: JSON.stringify({
        text: cleanText,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: voice.stability,
          similarity_boost: voice.similarityBoost,
        },
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as { detail?: { message?: string } | string };
      if (typeof errJson.detail === 'string') detail = errJson.detail;
      else if (errJson.detail?.message) detail = errJson.detail.message;
    } catch {
      // keep status code detail
    }
    throw new Error(`ElevenLabs voice error: ${detail}`);
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  if (audioBuffer.length === 0) {
    throw new Error('ElevenLabs returned an empty audio stream.');
  }

  return {
    audioBase64: audioBuffer.toString('base64'),
    mimeType: 'audio/mpeg',
    engine: 'elevenlabs',
    voiceLabel: voice.voiceLabel,
  };
}

export async function runPresenterSpeechToText(params: {
  audioBase64: string;
  mimeType: string;
  language?: string;
}): Promise<{
  transcript: string;
  engine: 'elevenlabs';
}> {
  const elevenLabsKey = getElevenLabsKey();
  if (!elevenLabsKey) {
    throw new Error(getMissingElevenLabsKeyError());
  }

  const audioBytes = Buffer.from(params.audioBase64, 'base64');
  const form = new FormData();
  form.append('model_id', 'scribe_v1');
  if (params.language) {
    const lower = params.language.toLowerCase();
    if (lower.includes('hindi')) form.append('language_code', 'hi');
    else if (lower.includes('kannada')) form.append('language_code', 'kn');
    else if (lower.includes('english')) form.append('language_code', 'en');
  }
  form.append(
    'file',
    new Blob([audioBytes], { type: params.mimeType || 'audio/wav' }),
    'recording.wav'
  );

  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: {
      'xi-api-key': elevenLabsKey,
    },
    body: form,
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as { detail?: { message?: string } | string };
      if (typeof errJson.detail === 'string') detail = errJson.detail;
      else if (errJson.detail?.message) detail = errJson.detail.message;
    } catch {
      // keep status code detail
    }
    throw new Error(`ElevenLabs transcription error: ${detail}`);
  }

  const data = (await res.json()) as { text?: string };
  const transcript = (data.text ?? '').trim();
  if (!transcript) {
    throw new Error('No clear speech detected in recording.');
  }

  return {
    transcript,
    engine: 'elevenlabs',
  };
}
