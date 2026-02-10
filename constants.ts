
export const APP_ROOT_FOLDER = '/Gemini_Studio/';

export const MODELS = {
  TEXT: 'gemini-3-flash-preview',
  IMAGE: 'gemini-2.5-flash-image', // Standard image generation
  IMAGE_HQ: 'gemini-3-pro-image-preview', // HQ Image generation
  AUDIO: 'gemini-2.5-flash-native-audio-preview-12-2025', // Native audio
  TTS: 'gemini-2.5-flash-preview-tts', // TTS specific
};

export const AUDIO_MODELS = [
    { id: 'gemini-2.5-flash-preview-tts', name: 'Gemini 2.5 Flash TTS (Optimized)' },
    { id: 'gemini-2.5-flash-native-audio-preview-12-2025', name: 'Gemini 2.5 Flash Audio (Native)' }
];

export const IMAGE_MODELS = [
    { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash (Standard)' },
    { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro (High Quality)' }
];

export const ASPECT_RATIOS = [
    { value: '1:1', label: 'Square (1:1)' },
    { value: '16:9', label: 'Landscape (16:9)' },
    { value: '9:16', label: 'Portrait (9:16)' },
    { value: '4:3', label: 'Standard (4:3)' },
    { value: '3:4', label: 'Vertical (3:4)' }
];

export const PREBUILT_VOICES = [
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Zephyr'
];

export const LANGUAGES = [
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'es-ES', name: 'Spanish' },
    { code: 'fr-FR', name: 'French' },
    { code: 'de-DE', name: 'German' },
    { code: 'ja-JP', name: 'Japanese' },
    { code: 'ko-KR', name: 'Korean' },
    { code: 'pt-BR', name: 'Portuguese' }
];

export const SPEEDS = [
    { value: 'Slow', label: 'Slow (0.75x)' },
    { value: 'Normal', label: 'Normal (1.0x)' },
    { value: 'Fast', label: 'Fast (1.25x)' },
    { value: 'Rapid', label: 'Rapid (1.5x)' }
];

export const PLATFORMS = ['YouTube', 'Podcast', 'Instagram', 'Corporate'];
export const TONES = ['Energetic', 'Professional', 'Humorous', 'Cinematic', 'Minimalist', 'Educational'];