import { Project, ProjectMetadata, AssetVersion, MediaType, Avatar, AppSettings, SubProject } from '../types';
import { logService } from './logService';
import { APP_ROOT_FOLDER, TONES } from '../constants';
import JSZip from 'jszip';

declare global {
  interface Window {
    gapi: any;
    google: any;
  }
}

const SETTINGS_KEY = 'gemini_studio_settings';
const TOKEN_KEY = 'gemini_studio_gdrive_token'; // Key for persisting auth
const SCOPES = 'https://www.googleapis.com/auth/drive.file';
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest';

// Global state for Drive Auth
let tokenClient: any;
let gapiInited = false;
let gisInited = false;
let isAuthorized = false;

// Helper: Extract meaningful error message from GAPI response
const getGapiErrorMessage = (e: any): string => {
  if (e?.result?.error?.message) return e.result.error.message;
  if (e?.message) return e.message;
  if (typeof e === 'string') return e;
  return JSON.stringify(e);
};

// Default Avatars (Fallback)
const DEFAULT_AVATARS: Avatar[] = [
    { id: 'google_puck', name: 'Puck', description: 'Bright, energetic, and helpful', voiceId: 'Puck' },
    { id: 'google_charon', name: 'Charon', description: 'Deep, grave, and serious', voiceId: 'Charon' },
    { id: 'google_kore', name: 'Kore', description: 'Calm, authoritative, and balanced', voiceId: 'Kore' },
    { id: 'google_fenrir', name: 'Fenrir', description: 'Rough, strong, and intense', voiceId: 'Fenrir' },
    { id: 'google_zephyr', name: 'Zephyr', description: 'Soft, airy, and gentle', voiceId: 'Zephyr' },
];

export const storageService = {
  // --- Auth & Init ---
  
  getSettings: (): AppSettings => {
      const data = localStorage.getItem(SETTINGS_KEY);
      return data ? JSON.parse(data) : {
          driveRootFolder: APP_ROOT_FOLDER.replace(/\//g, ''), // remove slashes for simple name
          defaultTone: TONES[1],
          autoSaveLogs: true,
          googleClientId: ''
      };
  },

  saveSettings: (settings: AppSettings) => {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      logService.add('System settings updated successfully', 'success');
  },

  isAuthenticated: () => isAuthorized,

  initGoogleDrive: async (callback: (isAuth: boolean) => void) => {
    const settings = storageService.getSettings();
    
    // 1. Environment Check
    const origin = window.location.origin;
    if (!origin || origin === 'null' || origin.startsWith('file') || origin.startsWith('blob')) {
        logService.add("CRITICAL: App is running in a restricted Preview/Sandboxed environment.", 'error');
        logService.add("Google Auth requires a valid web domain. Please click 'Open in New Tab' or deploy the app.", 'warning');
        return;
    }

    if (!settings.googleClientId) {
        logService.add("Google Client ID missing. Please add it in Settings.", 'warning');
        return;
    }

    // Wait for scripts loaded by index.html (async defer) with timeout
    const waitForScripts = () => new Promise<void>((resolve, reject) => {
        let attempts = 0;
        const check = () => {
            if (window.gapi && window.google && window.google.accounts) {
                resolve();
            } else {
                attempts++;
                if (attempts > 100) { // ~10 seconds
                    logService.add("Google API scripts failed to load. Check internet connection or CSP.", 'error');
                    reject(new Error("Timeout waiting for Google Scripts"));
                } else {
                    setTimeout(check, 100);
                }
            }
        };
        check();
    });

    try {
        await waitForScripts();

        // Initialize GAPI
        await new Promise<void>((resolve) => {
            window.gapi.load('client', async () => {
                try {
                    logService.add("Loading Drive API...", 'info');
                    // Note: We do NOT pass apiKey here. If the API Key provided in env is restricted 
                    // to Gemini/GenAI, passing it to Drive init will cause an "API Key Invalid" error.
                    // Since we are using OAuth 2.0 (User Credentials), the apiKey is not strictly required for init.
                    await window.gapi.client.init({
                        discoveryDocs: [DISCOVERY_DOC],
                    });
                    
                    // Critical Check: Ensure Drive API loaded
                    if (!window.gapi.client.drive) {
                        throw new Error("Drive API namespace not found in gapi.client");
                    }

                    gapiInited = true;

                    // CHECK FOR PERSISTED TOKEN
                    const storedTokenStr = localStorage.getItem(TOKEN_KEY);
                    if (storedTokenStr) {
                        try {
                            const storedToken = JSON.parse(storedTokenStr);
                            const now = Date.now();
                            // Buffer: consider expired if within 5 mins of expiration
                            if (storedToken.expiry_timestamp > now + 300000) {
                                window.gapi.client.setToken(storedToken);
                                isAuthorized = true;
                                logService.add("Restored session from local storage.", 'success');
                                callback(true);
                            } else {
                                logService.add("Previous session expired.", 'info');
                                localStorage.removeItem(TOKEN_KEY);
                            }
                        } catch (e) {
                            localStorage.removeItem(TOKEN_KEY);
                        }
                    }

                    resolve();
                } catch (e: any) {
                    const msg = getGapiErrorMessage(e);
                    logService.add(`GAPI Init Error: ${msg}`, 'error');
                    console.error("GAPI Init Error", e);
                    resolve(); // Resolve anyway to try GIS, though functionality will be limited
                }
            });
        });

        // Initialize GIS Token Client
        tokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: settings.googleClientId,
            scope: SCOPES,
            callback: async (resp: any) => {
                if (resp.error !== undefined) {
                    logService.add(`Auth Error: ${resp.error}`, 'error');
                    return;
                }
                
                // Save Token to LocalStorage
                // resp.expires_in is in seconds
                const tokenWithTimestamp = {
                    ...resp,
                    expiry_timestamp: Date.now() + (resp.expires_in * 1000)
                };
                localStorage.setItem(TOKEN_KEY, JSON.stringify(tokenWithTimestamp));

                // IMPORTANT: Pass the token to gapi.client so we can use gapi.client.drive.* methods
                if (window.gapi.client) {
                    window.gapi.client.setToken(resp);
                }

                isAuthorized = true;
                logService.add("Google Drive Authenticated Successfully", 'success');
                callback(true);
            },
        });
        gisInited = true;
        if (!isAuthorized) {
            logService.add("Ready to Connect to Drive", 'info');
        }

    } catch (e: any) {
        logService.add(`Initialization Error: ${getGapiErrorMessage(e)}`, 'error');
    }
  },

  signIn: () => {
      // Lazy initialization fallback: If we have an ID but client isn't ready, init now.
      if (!tokenClient || !gisInited) {
          const settings = storageService.getSettings();
          if (settings.googleClientId) {
              logService.add("Auth client not ready. Attempting initialization...", 'warning');
              storageService.initGoogleDrive((success) => {
                  if (success && tokenClient) {
                      tokenClient.requestAccessToken({ prompt: 'consent' });
                  }
              });
              return;
          }
      }

      if (tokenClient && gisInited) {
          // If we already have a token but user clicked "Connect" again, force prompt
          // Otherwise, if we think we are authorized, we might not need to do anything, 
          // but calling requestAccessToken is safe to refresh.
          tokenClient.requestAccessToken({ prompt: 'consent' });
      } else {
          logService.add("Auth client initializing... please wait a moment.", 'warning');
      }
  },

  // --- Drive Operations ---

  // Helper to ensure GAPI is ready before call
  ensureGapi: () => {
      if (!gapiInited || !window.gapi.client || !window.gapi.client.drive) {
          throw new Error("Drive API not fully initialized.");
      }
  },

  findFolder: async (name: string, parentId: string = 'root') => {
      try {
          storageService.ensureGapi();
          const cleanName = name.replace(/'/g, "\\'"); // Basic sanitization for query
          const response = await window.gapi.client.drive.files.list({
              q: `mimeType='application/vnd.google-apps.folder' and name='${cleanName}' and '${parentId}' in parents and trashed=false`,
              fields: 'files(id, name)',
              spaces: 'drive',
          });
          return response.result.files[0] ? response.result.files[0].id : null;
      } catch (e: any) {
          logService.add(`Error searching folder ${name}: ${getGapiErrorMessage(e)}`, 'error');
          return null;
      }
  },

  createFolder: async (name: string, parentId: string = 'root') => {
      try {
        storageService.ensureGapi();
        const fileMetadata = {
            'name': name,
            'mimeType': 'application/vnd.google-apps.folder',
            'parents': [parentId]
        };
        const response = await window.gapi.client.drive.files.create({
            resource: fileMetadata,
            fields: 'id'
        });
        return response.result.id;
      } catch (e: any) {
          logService.add(`Failed to create folder ${name}: ${getGapiErrorMessage(e)}`, 'error');
          throw e;
      }
  },

  getOrCreateRoot: async () => {
      const settings = storageService.getSettings();
      const rootName = settings.driveRootFolder || 'Gemini_Studio';
      let rootId = await storageService.findFolder(rootName);
      if (!rootId) {
          rootId = await storageService.createFolder(rootName);
          logService.add(`Created root folder: ${rootName}`, 'info');
      }
      return rootId;
  },

  uploadFile: async (blob: Blob, name: string, parentId: string, mimeType: string) => {
    const metadata = {
        name: name,
        mimeType: mimeType,
        parents: [parentId]
    };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', blob);

    const tokenObj = window.gapi.client.getToken();
    if (!tokenObj) throw new Error("No access token found");
    
    const accessToken = tokenObj.access_token;

    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webContentLink,webViewLink', {
        method: 'POST',
        headers: new Headers({ 'Authorization': 'Bearer ' + accessToken }),
        body: form
    });
    const json = await response.json();
    return json.id; // Return Drive ID
  },

  updateFile: async (fileId: string, blob: Blob, mimeType: string) => {
      const tokenObj = window.gapi.client.getToken();
      if (!tokenObj) throw new Error("No access token found");
      const accessToken = tokenObj.access_token;

      const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
          method: 'PATCH',
          headers: new Headers({ 
              'Authorization': 'Bearer ' + accessToken,
              'Content-Type': mimeType 
            }),
          body: blob
      });
      return await response.json();
  },

  downloadFile: async (fileId: string): Promise<Blob> => {
      const tokenObj = window.gapi.client.getToken();
      if (!tokenObj) throw new Error("No access token found");
      const accessToken = tokenObj.access_token;

      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
          headers: { 'Authorization': 'Bearer ' + accessToken }
      });
      if (!response.ok) throw new Error("Failed to download file");
      return await response.blob();
  },

  getFileJson: async (fileId: string): Promise<any> => {
      const blob = await storageService.downloadFile(fileId);
      const text = await blob.text();
      return JSON.parse(text);
  },

  // --- Project Implementation ---

  scanProjects: async (): Promise<ProjectMetadata[]> => {
      // Safe guard against premature execution
      if (!isAuthorized || !gapiInited || !window.gapi.client.drive) return [];
      
      try {
        const rootId = await storageService.getOrCreateRoot();
        
        const response = await window.gapi.client.drive.files.list({
            q: `'${rootId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
            fields: 'files(id, name)',
        });

        const projects: ProjectMetadata[] = [];
        
        if (response.result.files) {
            for (const folder of response.result.files) {
                const fileResp = await window.gapi.client.drive.files.list({
                    q: `'${folder.id}' in parents and name='metadata.json' and trashed=false`,
                    fields: 'files(id)',
                });
                
                if (fileResp.result.files && fileResp.result.files.length > 0) {
                    const metaFileId = fileResp.result.files[0].id;
                    try {
                        const meta = await storageService.getFileJson(metaFileId);
                        projects.push(meta);
                    } catch (e) {
                        console.warn("Invalid metadata in folder", folder.name);
                    }
                }
            }
        }
        return projects.sort((a, b) => b.createdAt - a.createdAt);
      } catch (e) {
          console.error("Scan failed", e);
          return [];
      }
  },

  createProject: async (metadata: ProjectMetadata): Promise<Project> => {
      storageService.ensureGapi();
      const rootId = await storageService.getOrCreateRoot();
      const projFolderId = await storageService.createFolder(metadata.name, rootId);
      
      await storageService.createFolder('Audio', projFolderId);
      await storageService.createFolder('Images', projFolderId);
      // No Video Folder
      
      const newProject: Project = {
          metadata: { ...metadata, id: projFolderId }, 
          subProjects: [],
          assets: { audio: [], image: [] }
      };

      const metaBlob = new Blob([JSON.stringify(newProject.metadata)], { type: 'application/json' });
      await storageService.uploadFile(metaBlob, 'metadata.json', projFolderId, 'application/json');

      logService.add(`Created project on Drive: ${metadata.name}`, 'success');
      return newProject;
  },

  deleteProject: async (id: string): Promise<void> => {
      storageService.ensureGapi();
      await window.gapi.client.drive.files.update({
          fileId: id,
          resource: { trashed: true }
      });
      logService.add('Project moved to trash', 'warning');
  },

  getProject: async (id: string): Promise<Project | null> => {
      storageService.ensureGapi();
      const fileResp = await window.gapi.client.drive.files.list({
          q: `'${id}' in parents and name='metadata.json' and trashed=false`,
          fields: 'files(id)',
      });
      if (!fileResp.result.files || fileResp.result.files.length === 0) return null;
      
      const meta = await storageService.getFileJson(fileResp.result.files[0].id);
      
      const stateResp = await window.gapi.client.drive.files.list({
          q: `'${id}' in parents and name='project_state.json' and trashed=false`,
          fields: 'files(id)',
      });
      
      if (stateResp.result.files && stateResp.result.files.length > 0) {
          const fullProject = await storageService.getFileJson(stateResp.result.files[0].id);
          // Gracefully handle missing asset arrays from old versions
          if (!fullProject.assets.audio) fullProject.assets.audio = [];
          if (!fullProject.assets.image) fullProject.assets.image = [];
          return fullProject;
      } else {
          return {
              metadata: meta,
              subProjects: [],
              assets: { audio: [], image: [] }
          };
      }
  },

  saveProjectState: async (project: Project) => {
      storageService.ensureGapi();
      const folderId = project.metadata.id;
      const content = new Blob([JSON.stringify(project)], { type: 'application/json' });
      
      const check = await window.gapi.client.drive.files.list({
          q: `'${folderId}' in parents and name='project_state.json' and trashed=false`,
          fields: 'files(id)',
      });
      
      if (check.result.files && check.result.files.length > 0) {
          await storageService.updateFile(check.result.files[0].id, content, 'application/json');
      } else {
          await storageService.uploadFile(content, 'project_state.json', folderId, 'application/json');
      }
  },

  createSubProject: async (projectId: string, name: string): Promise<SubProject> => {
      const project = await storageService.getProject(projectId);
      if (!project) throw new Error("Project not found");

      const newSub: SubProject = {
          id: `sub_${Date.now()}`,
          name: name,
          createdAt: Date.now()
      };
      project.subProjects.push(newSub);
      await storageService.saveProjectState(project);
      
      logService.add(`Synced SubProject to Drive`, 'success');
      return newSub;
  },

  saveAsset: async (projectId: string, type: MediaType, asset: AssetVersion): Promise<void> => {
      const project = await storageService.getProject(projectId);
      if (!project) throw new Error("Project not found");
      
      const folderName = type === 'audio' ? 'Audio' : 'Images';
      const folderId = await storageService.findFolder(folderName, projectId);
      
      if (!folderId) throw new Error(`Folder ${folderName} missing in project`);

      const res = await fetch(asset.fileUrl);
      const blob = await res.blob();
      
      // Dynamic Extension inference
      let ext = 'bin';
      if (blob.type.includes('wav')) ext = 'wav';
      else if (blob.type.includes('png')) ext = 'png';
      else if (blob.type.includes('jpeg') || blob.type.includes('jpg')) ext = 'jpg';
      
      const fileName = `${asset.prompt.slice(0, 20).replace(/[^a-z0-9]/gi, '_')}_${asset.id}.${ext}`;
      const driveId = await storageService.uploadFile(blob, fileName, folderId, blob.type);
      
      const updatedAsset = { ...asset, driveId, fileUrl: '' }; 
      
      project.assets[type].unshift(updatedAsset);
      project.metadata.currentVersionId = asset.id;
      
      await storageService.saveProjectState(project);
      
      logService.add(`Asset uploaded to Google Drive (${Math.round(blob.size/1024)}KB)`, 'success');
  },

  deleteAsset: async (projectId: string, type: MediaType, assetId: string): Promise<Project> => {
      const project = await storageService.getProject(projectId);
      if (!project) throw new Error("Project not found");

      const assetIndex = project.assets[type].findIndex(a => a.id === assetId);
      if (assetIndex === -1) return project; // Already gone?

      const asset = project.assets[type][assetIndex];

      // Delete from Drive if it exists
      if (asset.driveId) {
          try {
            storageService.ensureGapi();
            await window.gapi.client.drive.files.update({
                fileId: asset.driveId,
                resource: { trashed: true }
            });
            logService.add('Asset moved to trash in Drive', 'info');
          } catch (e) {
              console.warn("Failed to delete from Drive, removing reference only", e);
          }
      }

      // Remove from array
      project.assets[type].splice(assetIndex, 1);
      
      // Update current version if we deleted the current one
      if (project.metadata.currentVersionId === assetId) {
          project.metadata.currentVersionId = project.assets[type][0]?.id || '';
      }

      await storageService.saveProjectState(project);
      logService.add('Asset deleted', 'success');
      return project;
  },

  hydrateAssetUrl: async (driveId: string): Promise<string> => {
      if (!driveId) return '';
      try {
          const blob = await storageService.downloadFile(driveId);
          return URL.createObjectURL(blob);
      } catch (e) {
          console.error("Failed to hydrate asset", e);
          return '';
      }
  },

  // --- Avatars ---
  
  getAvatars: async (): Promise<Avatar[]> => {
      // If unauthorized or drive not ready, return defaults silently
      if (!isAuthorized || !gapiInited || !window.gapi.client.drive) return DEFAULT_AVATARS;
      
      try {
        const rootId = await storageService.getOrCreateRoot();
        const check = await window.gapi.client.drive.files.list({
            q: `'${rootId}' in parents and name='avatars.json' and trashed=false`,
            fields: 'files(id)',
        });
        
        if (check.result.files && check.result.files.length > 0) {
            return await storageService.getFileJson(check.result.files[0].id);
        }
      } catch (e) {
          console.warn("Could not fetch avatars from Drive, using defaults", e);
      }
      return DEFAULT_AVATARS;
  },

  saveAvatar: async (avatar: Avatar) => {
     const current = await storageService.getAvatars();
     const updated = [...current, avatar];
     
     const rootId = await storageService.getOrCreateRoot();
     const content = new Blob([JSON.stringify(updated)], { type: 'application/json' });
     
     const check = await window.gapi.client.drive.files.list({
          q: `'${rootId}' in parents and name='avatars.json' and trashed=false`,
          fields: 'files(id)',
      });
      
      if (check.result.files && check.result.files.length > 0) {
          await storageService.updateFile(check.result.files[0].id, content, 'application/json');
      } else {
          await storageService.uploadFile(content, 'avatars.json', rootId, 'application/json');
      }
      logService.add(`Synced avatar to Drive`, 'success');
  },

  downloadProjectZip: async (project: Project) => {
      logService.add("Zip export not supported in Drive mode yet. Files are already in your Drive folder!", 'info');
  }
};