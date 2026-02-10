import React, { useState, useEffect } from 'react';
import { storageService } from './services/storageService';
import { geminiService } from './services/geminiService';
import { ProjectList } from './components/ProjectList';
import { AvatarManager } from './components/AvatarManager';
import { NewProjectModal } from './components/NewProjectModal';
import { NewSubProjectModal } from './components/NewSubProjectModal';
import { SettingsModal } from './components/SettingsModal';
import { AssetPreview } from './components/AssetPreview';
import { LogViewer } from './components/LogViewer';
import { Button } from './components/Button';
import { Project, Avatar, MediaType, AssetVersion, SubProject } from './types';
import { Image as ImageIcon, Mic, Sparkles, AlertCircle, Layout, Terminal, PanelRightClose, PanelRightOpen, ChevronRight, Folder, Users, Settings, DownloadCloud, Plus, FolderOpen, ArrowLeft, Layers, HardDrive } from 'lucide-react';
import { logService } from './services/logService';
import { PREBUILT_VOICES, LANGUAGES, SPEEDS, AUDIO_MODELS, MODELS, TONES, IMAGE_MODELS, ASPECT_RATIOS } from './constants';

const App = () => {
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [activeSubProject, setActiveSubProject] = useState<SubProject | null>(null);
  const [isDriveConnected, setIsDriveConnected] = useState(false);
  
  const [avatars, setAvatars] = useState<Avatar[]>([]);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showNewSubProjectModal, setShowNewSubProjectModal] = useState(false);
  const [targetProjectId, setTargetProjectId] = useState<string | null>(null);
  
  // Layout State
  const [showLogs, setShowLogs] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'projects' | 'avatars'>('projects');

  // Editor State
  const [activeTab, setActiveTab] = useState<MediaType>('audio');
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Preview State
  const [viewedAsset, setViewedAsset] = useState<AssetVersion | null>(null);

  // Advanced Audio Settings State
  const [audioModel, setAudioModel] = useState(MODELS.TTS);
  const [selectedVoice, setSelectedVoice] = useState(''); 
  const [selectedLanguage, setSelectedLanguage] = useState(LANGUAGES[0].code);
  const [selectedSpeed, setSelectedSpeed] = useState(SPEEDS[1].value);
  const [selectedTone, setSelectedTone] = useState(TONES[0]);
  const [performanceNote, setPerformanceNote] = useState('');

  // Advanced Image Settings State
  const [imageModel, setImageModel] = useState(MODELS.IMAGE);
  const [aspectRatio, setAspectRatio] = useState(ASPECT_RATIOS[0].value);

  // Helper to load avatars
  const loadAvatars = async () => {
    const avs = await storageService.getAvatars();
    setAvatars(avs);
    if (!selectedVoice && avs.length > 0) {
        setSelectedVoice(avs[0].id);
    } else if (!selectedVoice) {
        setSelectedVoice(PREBUILT_VOICES[0]);
    }
  };

  const initDrive = () => {
      storageService.initGoogleDrive((success) => {
          setIsDriveConnected(success);
          if (success) {
              loadAvatars(); // Reload with Drive avatars if auth success
          }
      });
  };

  useEffect(() => {
    const init = async () => {
        logService.add("Initializing Gemini Studio...", 'info');
        // 1. Load defaults immediately so UI works
        await loadAvatars(); 
        
        // 2. Start Async Drive Init
        initDrive();
        storageService.getSettings();
    };
    init();
  }, []);

  // Hydrate asset URL if viewing a Drive-stored asset
  useEffect(() => {
      const hydrate = async () => {
          if (viewedAsset && viewedAsset.driveId && !viewedAsset.fileUrl) {
              logService.add(`Fetching asset content from Drive...`, 'info');
              const url = await storageService.hydrateAssetUrl(viewedAsset.driveId);
              setViewedAsset(prev => prev ? ({ ...prev, fileUrl: url }) : null);
          }
      };
      hydrate();
  }, [viewedAsset?.id]);

  // Sync settings when Project/SubProject changes
  useEffect(() => {
      if (activeProject) {
          if (activeProject.metadata.tone) setSelectedTone(activeProject.metadata.tone);
          
          const avatar = avatars.find(a => a.id === activeProject.metadata.primaryAvatarId);
          if (avatar) setSelectedVoice(avatar.id);
      }
  }, [activeProject, activeSubProject, avatars]);

  // Sync viewed asset history limited to active SubProject & Tab
  // Also clear errors when switching context
  useEffect(() => {
      setError(null);
      if (activeProject && activeSubProject) {
          const subAssets = activeProject.assets[activeTab].filter(a => a.subProjectId === activeSubProject.id);
          if (subAssets.length > 0) {
              setViewedAsset(subAssets[0]);
          } else {
              setViewedAsset(null);
          }
      } else {
          setViewedAsset(null);
      }
  }, [activeProject, activeSubProject, activeTab]);

  const handleConnectDrive = () => {
      const settings = storageService.getSettings();
      if (!settings.googleClientId) {
          logService.add("Google Client ID is missing. Please configure it in settings.", 'warning');
          setShowSettingsModal(true);
          return;
      }
      storageService.signIn();
  };

  const handleSelectProject = async (id: string) => {
    const proj = await storageService.getProject(id);
    setActiveProject(proj);
    setActiveSubProject(null); 
    setPrompt('');
    setPerformanceNote('');
    setError(null);
  };
  
  const handleSelectSubProjectFromSidebar = (sub: SubProject) => {
      setActiveSubProject(sub);
      setPrompt('');
      setError(null);
  };

  const handleCreateProject = async (data: any) => {
    try {
        // Note: ID will be assigned by Drive upon creation
        const newProj = await storageService.createProject({
            id: '', 
            createdAt: Date.now(),
            currentVersionId: '',
            ...data
        });
        setActiveProject(newProj);
        setActiveSubProject(null);
        setShowNewProjectModal(false);
    } catch (e: any) {
        logService.add(`Failed to create project: ${e.message}`, 'error');
        throw e; // Rethrow so modal handles it
    }
  };

  const handleDeleteProject = async (id: string) => {
      await storageService.deleteProject(id);
      if (activeProject?.metadata.id === id) {
          setActiveProject(null);
          setActiveSubProject(null);
      }
  };

  const handleCreateSubProject = (projectId: string) => {
      setTargetProjectId(projectId);
      setShowNewSubProjectModal(true);
  };

  const submitNewSubProject = async (name: string) => {
      if (!targetProjectId) return;
      
      try {
        await storageService.createSubProject(targetProjectId, name);
        // Refresh active project if it's the one we modified
        if (activeProject && activeProject.metadata.id === targetProjectId) {
            const updated = await storageService.getProject(targetProjectId);
            setActiveProject(updated);
        }
        setShowNewSubProjectModal(false);
        setTargetProjectId(null);
      } catch (e: any) {
          logService.add(`Failed to create subproject: ${e.message}`, 'error');
          throw e; // Rethrow so modal handles it
      }
  };

  const handleGenerate = async () => {
    if (!activeProject || !activeSubProject) return;
    setIsGenerating(true);
    setError(null);

    try {
        let resultUrl = '';
        
        const selectedAvatar = avatars.find(a => a.id === selectedVoice);
        const actualVoiceName = selectedAvatar ? selectedAvatar.voiceId : selectedVoice;
        const avatarStyle = selectedAvatar ? selectedAvatar.description : 'Neutral (Raw Voice)';
        
        if (activeTab === 'audio') {
            const style = `Project Tone: ${selectedTone}. Avatar Style: ${avatarStyle}.`;
            resultUrl = await geminiService.generateTTS(prompt, {
                model: audioModel,
                voiceName: actualVoiceName,
                language: LANGUAGES.find(l => l.code === selectedLanguage)?.name || 'English',
                speed: selectedSpeed,
                performanceNote: performanceNote,
                styleContext: style
            });
        } 
        else if (activeTab === 'image') {
            resultUrl = await geminiService.generateImage(prompt, {
                model: imageModel,
                aspectRatio: aspectRatio
            });
        }

        const newAsset: AssetVersion = {
            id: `ver_${Date.now()}`,
            timestamp: Date.now(),
            prompt: prompt, 
            mediaType: activeTab,
            fileUrl: resultUrl,
            subProjectId: activeSubProject.id,
            config: {
                audioModel,
                voiceSelection: selectedVoice, 
                voiceName: actualVoiceName, 
                avatarName: selectedAvatar?.name, 
                language: selectedLanguage,
                speed: selectedSpeed,
                tone: selectedTone,
                performanceNote,
                subProjectName: activeSubProject.name,
                imageModel: activeTab === 'image' ? imageModel : undefined,
                aspectRatio: activeTab === 'image' ? aspectRatio : "1:1"
            }
        };

        // Note: storageService now handles uploading to Drive and swapping fileUrl for driveId
        await storageService.saveAsset(activeProject.metadata.id, activeTab, newAsset);
        
        // Refresh
        const updated = await storageService.getProject(activeProject.metadata.id);
        setActiveProject(updated);
        
        // Update view to the new asset (it will be hydrated by the effect)
        const latest = updated?.assets[activeTab][0];
        // Pre-set with the local blob URL so we don't flash, 
        // but the effect will run and re-hydrate anyway (no harm)
        setViewedAsset({ ...latest!, fileUrl: resultUrl }); 

    } catch (err: any) {
        console.error(err);
        setError(err.message || 'Generation failed');
        logService.add(`Error: ${err.message}`, 'error');
    } finally {
        setIsGenerating(false);
    }
  };

  const handleRestoreVersion = (version: AssetVersion) => {
     setViewedAsset(version); // Trigger hydration
     setPrompt(version.prompt);
     
     if (version.config) {
         if (version.config.performanceNote !== undefined) setPerformanceNote(version.config.performanceNote);
         if (version.config.audioModel) setAudioModel(version.config.audioModel);
         if (version.config.voiceSelection) setSelectedVoice(version.config.voiceSelection);
         else if (version.config.voiceName) setSelectedVoice(version.config.voiceName);
         if (version.config.language) setSelectedLanguage(version.config.language);
         if (version.config.speed) setSelectedSpeed(version.config.speed);
         if (version.config.tone) setSelectedTone(version.config.tone);
         if (version.config.imageModel) setImageModel(version.config.imageModel);
         if (version.config.aspectRatio) setAspectRatio(version.config.aspectRatio);
     }
     
     if (version.mediaType !== activeTab) setActiveTab(version.mediaType);
     logService.add(`Loaded version ${version.id} settings`, 'info');
  };

  const handleDeleteAsset = async (version: AssetVersion) => {
      if (!activeProject) return;
      const updatedProject = await storageService.deleteAsset(activeProject.metadata.id, version.mediaType, version.id);
      setActiveProject(updatedProject);
      
      // If we deleted the currently viewed asset, reset the view
      if (viewedAsset?.id === version.id) {
          const subAssets = updatedProject.assets[activeTab].filter(a => a.subProjectId === activeSubProject?.id);
          setViewedAsset(subAssets.length > 0 ? subAssets[0] : null);
      }
  };

  const handleDownloadProject = async () => {
      if (activeProject) await storageService.downloadProjectZip(activeProject);
  };

  const getFilteredAssets = () => {
      if (!activeProject || !activeSubProject) return [];
      return activeProject.assets[activeTab].filter(a => a.subProjectId === activeSubProject.id);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30">
      
      {/* LEFT COLUMN: Navigation */}
      <div className="w-72 flex flex-col border-r border-slate-800 bg-slate-900/50 flex-shrink-0 z-20">
        <div className="h-14 px-4 border-b border-slate-800 flex items-center gap-3 bg-slate-900">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-900/20">
                <span className="text-lg">G</span>
            </div>
            <div>
                <h1 className="font-bold text-sm tracking-tight text-white">Gemini Studio</h1>
                <p className="text-[10px] text-slate-400 font-mono">v2.5 Pro Build</p>
            </div>
        </div>

        {/* Auth Status Banner */}
        {!isDriveConnected && (
             <div className="p-4 bg-indigo-900/20 border-b border-indigo-500/20">
                 <p className="text-xs text-indigo-300 mb-2">Connect Google Drive to start saving projects.</p>
                 <Button size="sm" onClick={handleConnectDrive} className="w-full text-xs">
                     <HardDrive className="w-3 h-3 mr-2" /> Connect Drive
                 </Button>
             </div>
        )}
        
        <div className="flex border-b border-slate-800 bg-slate-900/80">
            <button onClick={() => setSidebarTab('projects')} className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold transition-all border-b-2 ${sidebarTab === 'projects' ? 'border-indigo-500 text-white bg-slate-800/50' : 'border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/30'}`}>
                <Folder className="w-3.5 h-3.5" /> Projects
            </button>
            <button onClick={() => setSidebarTab('avatars')} className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold transition-all border-b-2 ${sidebarTab === 'avatars' ? 'border-indigo-500 text-white bg-slate-800/50' : 'border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/30'}`}>
                <Users className="w-3.5 h-3.5" /> Avatars
            </button>
        </div>

        <div className="flex-1 overflow-hidden relative bg-slate-900/30">
            <div className={`absolute inset-0 transition-opacity duration-300 ${sidebarTab === 'projects' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}>
                 {isDriveConnected ? (
                    <ProjectList 
                        onSelectProject={handleSelectProject} 
                        onSelectSubProject={handleSelectSubProjectFromSidebar}
                        onDeleteProject={handleDeleteProject}
                        onCreateSubProject={handleCreateSubProject}
                        activeProjectId={activeProject?.metadata.id}
                        activeSubProjectId={activeSubProject?.id}
                        currentProject={activeProject}
                        onCreateNew={() => setShowNewProjectModal(true)}
                    />
                 ) : (
                     <div className="p-8 text-center text-slate-500 text-xs italic">
                         Please connect Drive to view projects.
                     </div>
                 )}
            </div>
            <div className={`absolute inset-0 transition-opacity duration-300 ${sidebarTab === 'avatars' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}>
                 <AvatarManager 
                    avatars={avatars}
                    onSelect={(a) => {
                         console.log("Selected avatar", a);
                         logService.add(`Previewed avatar: ${a.name}`, 'info');
                    }}
                    onAvatarCreated={loadAvatars}
                    selectedAvatarId={activeProject?.metadata.primaryAvatarId}
                />
            </div>
        </div>

        <div className="p-3 border-t border-slate-800 bg-slate-900/80">
            <button onClick={() => setShowSettingsModal(true)} className="w-full flex items-center gap-3 p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-all text-sm font-medium">
                <Settings className="w-4 h-4" /> <span>Global Settings</span>
            </button>
        </div>
      </div>

      {/* CENTER COLUMN: Editor & Logs */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950 relative z-10">
        
        {/* Main Content Area (Scrollable) */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
            {activeProject ? (
                <div className="flex flex-col h-full">
                    {/* Header */}
                    <div className="h-14 px-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 backdrop-blur-sm z-10 flex-shrink-0">
                        <div className="flex items-center gap-4">
                            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                {activeSubProject && (
                                    <>
                                        <button onClick={() => setActiveSubProject(null)} className="text-slate-400 hover:text-white transition-colors">
                                            {activeProject.metadata.name}
                                        </button>
                                        <span className="text-slate-600">/</span>
                                    </>
                                )}
                                {!activeSubProject ? activeProject.metadata.name : activeSubProject.name}
                            </h2>
                            
                            <div className="h-4 w-px bg-slate-700"></div>
                            <div className="flex items-center gap-3">
                                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                                    {activeProject.metadata.platform}
                                </span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button onClick={handleDownloadProject} size="sm" variant="secondary" className="mr-2" title="Download Entire Project">
                                <DownloadCloud className="w-4 h-4 mr-2" /> Export
                            </Button>
                            <button onClick={() => setShowLogs(!showLogs)} className={`p-2 rounded-md transition-all ${showLogs ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                                <Terminal className="w-4 h-4" />
                            </button>
                            <button onClick={() => setShowRightPanel(!showRightPanel)} className={`p-2 rounded-md transition-all ${showRightPanel ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                                {showRightPanel ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    {/* Content Logic: SubProject Dashboard OR Editor */}
                    {!activeSubProject ? (
                        // PROJECT DASHBOARD (SubProject List)
                        <div className="flex-1 p-8 overflow-y-auto">
                            <div className="max-w-4xl mx-auto">
                                <div className="flex justify-between items-end mb-6">
                                    <div>
                                        <h2 className="text-2xl font-bold text-white mb-1">SubProjects & Scenes</h2>
                                        <p className="text-slate-400 text-sm">Select a subproject to start generating assets.</p>
                                    </div>
                                    <Button onClick={() => handleCreateSubProject(activeProject.metadata.id)}>
                                        <Plus className="w-4 h-4 mr-2" /> New SubProject
                                    </Button>
                                </div>

                                {(!activeProject.subProjects || activeProject.subProjects.length === 0) ? (
                                    <div className="border border-dashed border-slate-700 rounded-xl p-12 flex flex-col items-center justify-center text-slate-500 bg-slate-900/30">
                                        <Layers className="w-12 h-12 mb-4 opacity-50" />
                                        <h3 className="text-lg font-medium text-slate-300 mb-2">No SubProjects Created</h3>
                                        <p className="max-w-md text-center mb-6">Assets must be organized into SubProjects. Create one to begin generating content.</p>
                                        <Button onClick={() => handleCreateSubProject(activeProject.metadata.id)} variant="secondary">
                                            Create First SubProject
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {activeProject.subProjects.map(sub => (
                                            <div 
                                                key={sub.id}
                                                onClick={() => setActiveSubProject(sub)}
                                                className="bg-slate-900 border border-slate-700 hover:border-indigo-500 hover:shadow-lg hover:shadow-indigo-900/20 p-5 rounded-xl cursor-pointer transition-all group"
                                            >
                                                <div className="flex justify-between items-start mb-4">
                                                    <div className="p-3 bg-indigo-500/10 rounded-lg text-indigo-400 group-hover:text-white group-hover:bg-indigo-600 transition-colors">
                                                        <FolderOpen className="w-6 h-6" />
                                                    </div>
                                                    <span className="text-xs text-slate-500 font-mono">
                                                        {new Date(sub.createdAt).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                <h3 className="font-bold text-white text-lg mb-1">{sub.name}</h3>
                                                <div className="text-xs text-slate-400 flex items-center gap-2">
                                                    Click to enter studio <ChevronRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        // EDITOR INTERFACE
                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            <div className="max-w-4xl mx-auto p-8 pb-32">
                                {/* Tab Switcher */}
                                <div className="mb-8 flex justify-between items-center">
                                    <div className="flex gap-1 p-1 bg-slate-900 rounded-lg inline-flex border border-slate-800 shadow-sm">
                                        {(['audio', 'image'] as MediaType[]).map(type => (
                                            <button
                                                key={type}
                                                onClick={() => setActiveTab(type)}
                                                className={`px-5 py-2.5 rounded-md font-medium text-sm flex items-center gap-2.5 transition-all ${activeTab === type ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                                            >
                                                {type === 'audio' && <Mic className="w-4 h-4" />}
                                                {type === 'image' && <ImageIcon className="w-4 h-4" />}
                                                {type.charAt(0).toUpperCase() + type.slice(1)}
                                            </button>
                                        ))}
                                    </div>
                                    <button onClick={() => setActiveSubProject(null)} className="text-sm text-slate-500 hover:text-white flex items-center gap-1">
                                        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
                                    </button>
                                </div>

                                {/* Input Area */}
                                <div className="space-y-6">
                                    {/* AUDIO SETTINGS */}
                                    {activeTab === 'audio' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4 bg-slate-900/50 p-4 rounded-xl border border-slate-800 animate-in fade-in slide-in-from-top-1">
                                            <div className="col-span-1 md:col-span-2 xl:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">AI Model</label>
                                                <select value={audioModel} onChange={e => setAudioModel(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    {AUDIO_MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                                </select>
                                            </div>
                                            <div className="col-span-1 xl:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">Voice & Avatar</label>
                                                <select value={selectedVoice} onChange={e => setSelectedVoice(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    <optgroup label="Library Avatars">
                                                        {avatars.map(a => <option key={a.id} value={a.id}>{a.name} ({a.voiceId})</option>)}
                                                    </optgroup>
                                                    <optgroup label="Raw Models">
                                                        {PREBUILT_VOICES.map(v => <option key={v} value={v}>Raw: {v}</option>)}
                                                    </optgroup>
                                                </select>
                                            </div>
                                            <div className="col-span-1 md:col-span-1 xl:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">Tone</label>
                                                <select value={selectedTone} onChange={e => setSelectedTone(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    {TONES.map(t => <option key={t} value={t}>{t}</option>)}
                                                </select>
                                            </div>
                                            <div className="col-span-1 xl:col-span-3">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">Language</label>
                                                <select value={selectedLanguage} onChange={e => setSelectedLanguage(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                                                </select>
                                            </div>
                                            <div className="col-span-1 xl:col-span-3">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">Speed</label>
                                                <select value={selectedSpeed} onChange={e => setSelectedSpeed(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    {SPEEDS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    )}

                                    {/* IMAGE SETTINGS */}
                                    {activeTab === 'image' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/50 p-4 rounded-xl border border-slate-800 animate-in fade-in slide-in-from-top-1">
                                            <div className="col-span-1">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">Image Model</label>
                                                <select value={imageModel} onChange={e => setImageModel(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    {IMAGE_MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                                </select>
                                            </div>
                                            <div className="col-span-1">
                                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 ml-1">Aspect Ratio</label>
                                                <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500">
                                                    {ASPECT_RATIOS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <div className="flex justify-between items-baseline mb-2">
                                            <label className="block text-sm font-semibold text-slate-300">
                                                {activeTab === 'audio' ? 'Script Content' : 'Prompt Description'}
                                            </label>
                                            <span className="text-xs text-slate-500">Generating in: <span className="text-indigo-400 font-bold">{activeSubProject.name}</span></span>
                                        </div>
                                        <div className="relative group">
                                            <textarea
                                                value={prompt}
                                                onChange={e => setPrompt(e.target.value)}
                                                placeholder={activeTab === 'audio' ? "Enter the script you want the avatar to speak..." : "Describe the image or video you want to generate..."}
                                                className="w-full h-48 bg-slate-900 border border-slate-700 rounded-xl p-5 text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none font-mono text-sm leading-relaxed shadow-inner transition-colors"
                                            />
                                            <div className="absolute bottom-4 right-4 text-xs text-slate-600 pointer-events-none">
                                                {prompt.length} chars
                                            </div>
                                        </div>
                                    </div>

                                    {activeTab === 'audio' && (
                                        <div className="bg-gradient-to-r from-indigo-900/20 to-purple-900/20 border border-indigo-500/20 rounded-xl p-5 space-y-3">
                                            <label className="text-sm font-semibold text-indigo-300 flex items-center gap-2">
                                                <Sparkles className="w-4 h-4" /> Performance Direction
                                            </label>
                                            <div className="flex gap-3">
                                                <input 
                                                    type="text"
                                                    value={performanceNote}
                                                    onChange={e => setPerformanceNote(e.target.value)}
                                                    placeholder='e.g., "Read this with increasing excitement", "Whisper the last sentence"'
                                                    className="flex-1 bg-slate-950/50 border border-slate-700/50 rounded-lg p-3 text-sm focus:border-indigo-500 outline-none text-indigo-100 placeholder-indigo-300/30"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {error && (
                                        <div className="p-4 bg-red-900/20 border border-red-800/50 rounded-lg text-red-300 text-sm flex items-start gap-3">
                                            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" /> 
                                            <span>{error}</span>
                                        </div>
                                    )}

                                    <div className="flex justify-end pt-4 pb-8">
                                        <Button onClick={handleGenerate} isLoading={isGenerating} disabled={!prompt.trim()} className="px-8 py-3 text-base shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/40 transition-all">
                                            <Sparkles className="w-5 h-5 mr-2" />
                                            Generate {activeTab}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 bg-slate-950 relative">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900/10 via-slate-950 to-slate-950 pointer-events-none"></div>
                    <div className="z-10 flex flex-col items-center relative">
                        {/* Header Controls even in Welcome Screen */}
                        <div className="absolute -top-32 right-0 flex items-center gap-2">
                            <button onClick={() => setShowLogs(!showLogs)} className={`p-2 rounded-md transition-all ${showLogs ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                                <Terminal className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="w-24 h-24 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-6 shadow-2xl rotate-3">
                            <Layout className="w-12 h-12 text-indigo-500 opacity-80" />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-3">Welcome to Gemini Studio</h2>
                        <p className="text-slate-400 max-w-md text-center mb-8 text-sm leading-relaxed">
                            Select a project to view its subprojects, or start a new creative session.
                        </p>
                        <div className="flex gap-4">
                            {isDriveConnected ? (
                                <Button className="px-6 py-3" variant="primary" onClick={() => setShowNewProjectModal(true)}>
                                    <ChevronRight className="w-4 h-4 mr-1" />
                                    Create New Project
                                </Button>
                            ) : (
                                <Button className="px-6 py-3" variant="primary" onClick={handleConnectDrive}>
                                    <HardDrive className="w-4 h-4 mr-2" />
                                    Connect Drive to Start
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {showLogs && (
                <div className="h-48 flex-shrink-0 border-t border-slate-800 transition-all z-20 bg-slate-900">
                    <LogViewer onClose={() => setShowLogs(false)} className="h-full" />
                </div>
            )}
        </div>
      </div>

      {/* RIGHT COLUMN: Assets */}
      {showRightPanel && (
        <div className="w-96 border-l border-slate-800 bg-slate-900/30 flex-shrink-0 transition-all z-20">
            {activeProject && activeSubProject ? (
                <AssetPreview 
                    type={activeTab}
                    currentAsset={viewedAsset}
                    history={getFilteredAssets()}
                    onRestore={handleRestoreVersion}
                    onDelete={handleDeleteAsset}
                />
            ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-4">
                    <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center">
                        <ImageIcon className="w-6 h-6 opacity-20" />
                    </div>
                    <p className="text-sm font-medium text-center px-6">
                        {activeProject ? "Select a SubProject to view assets" : "No active project"}
                    </p>
                </div>
            )}
        </div>
      )}

      {showNewProjectModal && (
        <NewProjectModal 
            avatars={avatars}
            onClose={() => setShowNewProjectModal(false)}
            onSubmit={handleCreateProject}
        />
      )}

      {showNewSubProjectModal && (
        <NewSubProjectModal 
            onClose={() => setShowNewSubProjectModal(false)}
            onSubmit={submitNewSubProject}
        />
      )}
      
      {showSettingsModal && (
          <SettingsModal 
            onClose={() => setShowSettingsModal(false)}
            onSave={storageService.saveSettings}
          />
      )}
    </div>
  );
};

export default App;