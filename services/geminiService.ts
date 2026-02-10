import { GoogleGenAI, Modality } from "@google/genai";
import { MODELS } from "../constants";
import { logService } from "./logService";

// Helper: Convert Base64 to Uint8Array
const base64ToUint8Array = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Helper: Write string to DataView
const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

// Helper: Create WAV Header
const createWavHeader = (dataLength: number, sampleRate: number = 24000, numChannels: number = 1, bitsPerSample: number = 16) => {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);

  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // RIFF chunk length
  view.setUint32(4, 36 + dataLength, true);
  // WAVE identifier
  writeString(view, 8, 'WAVE');
  // fmt chunk identifier
  writeString(view, 12, 'fmt ');
  // fmt chunk length
  view.setUint32(16, 16, true);
  // Sample format (1 is PCM)
  view.setUint16(20, 1, true);
  // Channel count
  view.setUint16(22, numChannels, true);
  // Sample rate
  view.setUint32(24, sampleRate, true);
  // Byte rate (sampleRate * blockAlign)
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  // Block align (numChannels * bitsPerSample / 8)
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  // Bits per sample
  view.setUint16(34, bitsPerSample, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, dataLength, true);

  return buffer;
};

export interface AudioGenerationConfig {
    model: string;
    voiceName: string;
    language: string;
    speed: string;
    performanceNote: string;
    styleContext: string; // Project tone, avatar style description
}

export interface ImageGenerationConfig {
    model: string;
    aspectRatio: string;
}

export const geminiService = {
  checkApiKey: () => {
    return !!process.env.API_KEY;
  },

  generateText: async (prompt: string, systemInstruction?: string) => {
    logService.add(`Generating text with model ${MODELS.TEXT}...`, 'info');
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: MODELS.TEXT,
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
      }
    });
    logService.add('Text generation complete', 'success');
    return response.text;
  },

  generateImage: async (prompt: string, config: ImageGenerationConfig) => {
    const { model, aspectRatio } = config;
    logService.add(`Generating image with model ${model || MODELS.IMAGE} (${aspectRatio})...`, 'info');
    
    // Check for API key if using Pro model (often requires paid tier check in some contexts, simplified here)
    if (model === 'gemini-3-pro-image-preview') {
         if ((window as any).aistudio && !await (window as any).aistudio.hasSelectedApiKey()) {
            await (window as any).aistudio.openSelectKey();
        }
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: model || MODELS.IMAGE,
      contents: { parts: [{ text: prompt }] },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio || "1:1",
        },
        safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        ]
      }
    });

    // Extract image
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        logService.add('Image generation complete', 'success');
        const mimeType = part.inlineData.mimeType || 'image/png';
        return `data:${mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image generated");
  },

  generateTTS: async (text: string, config: AudioGenerationConfig) => {
    const { model, voiceName, language, speed, performanceNote, styleContext } = config;
    
    logService.add(`Generating speech (Model: ${model}, Voice: ${voiceName})...`, 'info');
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Construct a rich multimodal prompt
    const prompt = `
      Task: Text-to-Speech
      Language: ${language}
      Speaking Rate: ${speed}
      Context/Style: ${styleContext}
      Performance Instruction: ${performanceNote}
      
      Text to Speak: 
      "${text}"
    `;

    const response = await ai.models.generateContent({
      model: model || MODELS.TTS,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName || 'Puck' },
          },
        },
        safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        ]
      },
    });

    const candidate = response.candidates?.[0];
    
    // Debugging Help: Check why content might be missing
    if (candidate?.finishReason !== 'STOP') {
        if (candidate?.finishReason === 'SAFETY') {
             throw new Error("Generation blocked by safety settings. Try a less explicit prompt.");
        }
        if (candidate?.finishReason) {
            logService.add(`Generation finished with reason: ${candidate.finishReason}`, 'warning');
        }
    }

    const base64Audio = candidate?.content?.parts?.[0]?.inlineData?.data;
    
    if (!base64Audio) {
        console.error("Full Response:", response);
        throw new Error("No audio generated. The model may have refused the request or encountered an error.");
    }

    // Convert Base64 to Raw PCM Bytes
    const pcmBytes = base64ToUint8Array(base64Audio);
    logService.add(`Received ${pcmBytes.length} bytes of raw audio data.`, 'info');

    // Wrap in WAV Header (24kHz, 16-bit, Mono)
    const wavHeader = createWavHeader(pcmBytes.length, 24000, 1, 16);
    
    // Create Blob
    const wavBlob = new Blob([wavHeader, pcmBytes], { type: 'audio/wav' });
    const wavUrl = URL.createObjectURL(wavBlob);
    
    logService.add(`Audio processed into WAV format (${Math.round(wavBlob.size / 1024)}kb). Ready for playback.`, 'success');
    return wavUrl;
  }
};