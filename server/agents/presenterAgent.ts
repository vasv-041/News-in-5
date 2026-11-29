import type { PresentationStyle } from '../../src/types/news.ts';
import { getGeminiClient } from '../geminiClient.ts';

type GeminiVoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export function selectVoiceForStyle(style: PresentationStyle | string): {
  voiceName: GeminiVoiceName;
  speechStyle: string;
} {
  switch (style) {
    case 'Professional':
      return {
        voiceName: 'Charon',
        speechStyle: 'Measured, authoritative, calm radio news anchor with warm articulation',
      };
    case 'Storyteller':
      return {
        voiceName: 'Zephyr',
        speechStyle: 'Warm, expressive narrative radio host with natural pacing',
      };
    case 'Journalistic':
      return {
        voiceName: 'Fenrir',
        speechStyle: 'Crisp, poised broadcast journalist delivering clear verified facts',
      };
    case 'Short and direct':
      return {
        voiceName: 'Puck',
        speechStyle: 'Brisk, clear, concise newsreader with clean pauses',
      };
    case 'Friendly and casual':
    case 'Conversational':
    default:
      return {
        voiceName: 'Kore',
        speechStyle: 'Warm, conversational morning radio presenter speaking naturally to one listener',
      };
  }
}

export async function runPresenterSpeechSynthesis(params: {
  text: string;
  presentationStyle: PresentationStyle | string;
  language?: string;
}): Promise<{ audioBase64: string; mimeType: string } | null> {
  const ai = getGeminiClient();
  if (!ai) {
    return null;
  }

  const cleanText = params.text.trim().slice(0, 2600);
  if (!cleanText) {
    return null;
  }

  const { voiceName, speechStyle } = selectVoiceForStyle(params.presentationStyle);
  const langSuffix =
    params.language && params.language !== 'English'
      ? ` in natural ${params.language}`
      : '';

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: `${speechStyle}${langSuffix}`,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part.inlineData?.data) {
        return {
          audioBase64: part.inlineData.data,
          mimeType: part.inlineData.mimeType || 'audio/wav',
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function cleanDictationFlowText(raw: string): string {
  if (!raw) return '';
  let text = raw
    // Strip common spoken fillers
    .replace(/\b(um+|uh+|er+|ah+|you know|sort of|kind of)\b[,\s]*/gi, ' ')
    // Handle mid-sentence self-corrections ("... actually ..." / "... I mean ...")
    .replace(/[^.?!;]+?\b(?:actually|wait no|i mean|sorry)\b[,\s]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > 0) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}

export async function runWisprFlowDictation(params: {
  audioBase64: string;
  mimeType: string;
  language?: string;
}): Promise<{
  transcript: string;
  rawTranscript: string;
  engine: 'wispr-flow' | 'gemini-flow';
}> {
  const wisprKey = process.env.WISPR_FLOW_API_KEY?.trim();

  // 1. Call Wispr Flow Voice Interface API directly when WISPR_FLOW_API_KEY is configured
  if (wisprKey && params.mimeType.includes('wav')) {
    try {
      const langCode = params.language?.toLowerCase().includes('hindi')
        ? ['hi']
        : params.language?.toLowerCase().includes('kannada')
          ? ['kn']
          : ['en'];

      const res = await fetch('https://platform-api.wisprflow.ai/api/v1/dash/api', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wisprKey}`,
        },
        body: JSON.stringify({
          audio: params.audioBase64,
          language: langCode,
          context: {
            app: { name: 'News in 5', type: 'other' },
            dictionary_context: ['News in 5', 'Perspective Dial', 'India', 'AI', 'Economy'],
          },
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        const data = (await res.json()) as { text?: string; transcript?: string };
        const flowText = (data.text || data.transcript || '').trim();
        if (flowText) {
          return {
            transcript: flowText,
            rawTranscript: flowText,
            engine: 'wispr-flow',
          };
        }
      }
    } catch {
      // Fall through cleanly to Gemini Flow-style transcription
    }
  }

  // 2. Gemini Audio Transcription + Flow Auto-Edit cleanup
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('Speech transcription service is unavailable.');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType || 'audio/wav',
            data: params.audioBase64,
          },
        },
        {
          text: 'Transcribe the speaker cleanly, removing filler words like um or uh and applying any mid-sentence self-corrections naturally.',
        },
      ],
    },
  });

  const rawTranscript = (response.text ?? '').trim();
  const transcript = cleanDictationFlowText(rawTranscript);
  return {
    transcript: transcript || rawTranscript,
    rawTranscript,
    engine: 'gemini-flow',
  };
}
