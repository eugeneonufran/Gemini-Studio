
export type MediaType = 'audio' | 'image';

export type Platform = 'YouTube' | 'Podcast' | 'Instagram' | 'Corporate';

export interface Avatar {
  id: string;
  name: string;
  description: string; // The "Style Prompt"
  sampleAudioUrl?: string; // URL to the uploaded sample
  voiceId: string; // Mapped to Gemini voice names (Puck, Kore, etc.) or a custom ID
}

export interface SubProject {
  id: string;
  name: string;
  createdAt: number;
}

export interface AssetVersion {
  id: string;
  timestamp: number;
  prompt: string;
  mediaType: MediaType;
  fileUrl: string; // Local Blob URL (temporary)
  driveId?: string; // Google Drive File ID (persistent)
  subProjectId: string; // Mandatory: Assets must belong to a subproject
  config?: Record<string, any>;
}

export interface ProjectMetadata {
  id: string;
  name: string;
  platform: Platform;
  tone: string;
  primaryAvatarId?: string;
  createdAt: number;
  currentVersionId: string;
}

export interface Project {
  metadata: ProjectMetadata;
  subProjects: SubProject[];
  assets: {
    audio: AssetVersion[];
    image: AssetVersion[];
  };
}

export interface AppSettings {
  driveRootFolder: string;
  defaultTone: string;
  autoSaveLogs: boolean;
  googleClientId: string; // Added for Google Drive API Auth
}