import React, { useState, useEffect } from 'react';
import { Download, Clock, Edit3, ArrowLeft, Headphones, Music, FileAudio, Settings2, Share2, Info, AlertTriangle, RefreshCw, Loader2, Trash2 } from 'lucide-react';
import { AssetVersion, MediaType } from '../types';
import { Button } from './Button';

interface AssetPreviewProps {
  currentAsset: AssetVersion | null;
  history: AssetVersion[];
  type: MediaType;
  onRestore: (asset: AssetVersion) => void;
  onDelete: (asset: AssetVersion) => void;
}

export const AssetPreview: React.FC<AssetPreviewProps> = ({ currentAsset, history, type, onRestore, onDelete }) => {
  const [imgError, setImgError] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  
  // Reset states when asset changes
  useEffect(() => {
    setImgError(false);
    
    if (type === 'image' && currentAsset) {
        setImgLoading(true);
    } else {
        setImgLoading(false);
    }
  }, [currentAsset?.id, currentAsset?.fileUrl, type]);
  
  // Helper to calculate version number based on index (history is usually sorted newest first)
  const getVersionLabel = (index: number, total: number) => {
    return `Version ${total - index}`;
  };

  const handleRetry = () => {
    // Force re-restore which triggers re-hydration in parent
    if (currentAsset) onRestore(currentAsset);
  };
  
  const handleDelete = (e: React.MouseEvent, version: AssetVersion) => {
      e.stopPropagation();
      if (window.confirm("Are you sure you want to delete this version?")) {
          onDelete(version);
      }
  };

  // Determine if we are waiting for hydration (Drive fetch)
  const isHydrating = currentAsset && currentAsset.driveId && !currentAsset.fileUrl;
  const isLoading = isHydrating || (type === 'image' && imgLoading);
  const isError = imgError;

  return (
    <div className="flex flex-col h-full bg-slate-900/50 border-l border-slate-800">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-900 flex justify-between items-center flex-shrink-0">
        <h3 className="font-semibold text-sm flex items-center gap-2 text-slate-200">
          Preview
          <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded uppercase text-slate-400 border border-slate-700 font-mono tracking-wide">{type}</span>
        </h3>
        {currentAsset && currentAsset.fileUrl && (
             <a href={currentAsset.fileUrl} download={`gemini_${type}_${currentAsset.id}.${type === 'audio' ? 'wav' : 'png'}`} className="flex items-center text-indigo-400 hover:text-indigo-300 text-xs gap-1 font-medium transition-colors">
               <Download className="w-3.5 h-3.5" /> Save
             </a>
        )}
      </div>

      {/* Main Preview Area - Flexible Height */}
      <div className="flex-1 bg-black/40 relative flex items-center justify-center min-h-[250px] overflow-hidden">
        {currentAsset ? (
          <div className="w-full h-full p-6 flex flex-col items-center justify-center">
            
            {isLoading && !isError && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/80 backdrop-blur-sm transition-all">
                    <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-3" />
                    <p className="text-xs text-indigo-300 font-medium">
                        {isHydrating ? "Downloading from Drive..." : "Loading Media..."}
                    </p>
                </div>
            )}

            {type === 'image' && (
              imgError ? (
                  <div className="flex flex-col items-center text-slate-500 gap-3">
                      <AlertTriangle className="w-10 h-10 opacity-50 text-amber-500" />
                      <div className="text-center">
                          <p className="text-sm font-medium text-slate-300">Image failed to load</p>
                          <p className="text-xs max-w-[200px] mt-1">The image data might be incomplete or the link expired.</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={handleRetry}>
                          <RefreshCw className="w-3 h-3 mr-2" /> Retry Download
                      </Button>
                  </div>
              ) : (
                  currentAsset.fileUrl && (
                    <img 
                        src={currentAsset.fileUrl} 
                        alt="Generated Content" 
                        className={`max-w-full max-h-full rounded-md shadow-2xl object-contain border border-slate-800 transition-opacity duration-300 ${imgLoading ? 'opacity-0' : 'opacity-100'}`}
                        onLoad={() => setImgLoading(false)}
                        onError={() => {
                            setImgLoading(false);
                            setImgError(true);
                        }}
                    />
                  )
              )
            )}
            
            {type === 'audio' && (
              <div className="w-full max-w-sm">
                 <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-700/50 shadow-2xl flex flex-col items-center gap-6 backdrop-blur-sm">
                     {/* Audio Visualizer Placeholder */}
                     <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex items-center justify-center border border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.2)] animate-pulse-slow">
                        <Headphones className="w-8 h-8 text-indigo-400" />
                     </div>
                     
                     <div className="w-full space-y-2">
                         <div className="flex justify-between items-center px-1">
                            <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">WAV • 24kHz</span>
                            <span className="text-[10px] text-indigo-400 font-semibold">{currentAsset.config?.voiceName || 'Gemini'}</span>
                         </div>
                         <audio 
                            key={currentAsset.id} 
                            src={currentAsset.fileUrl} 
                            controls 
                            preload="metadata"
                            className="w-full h-8 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                         />
                     </div>
                 </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-slate-600 flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-slate-800/50 flex items-center justify-center">
                <Settings2 className="w-6 h-6 opacity-40" />
            </div>
            <p className="text-sm font-medium">Ready to generate</p>
          </div>
        )}
      </div>

      {/* Details Panel - Static Height but scrollable content if needed */}
      {currentAsset && (
          <div className="bg-slate-900 border-t border-slate-800 p-4 flex-shrink-0 max-h-[180px] overflow-y-auto">
               <div className="flex items-start gap-3">
                   <div className="flex-shrink-0 mt-0.5">
                       <Info className="w-4 h-4 text-slate-500" />
                   </div>
                   <div className="flex-1 space-y-3">
                       <div>
                           <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-1">Prompt</div>
                           <p className="text-sm text-slate-300 italic leading-relaxed">"{currentAsset.prompt}"</p>
                       </div>
                       
                       {/* Config Tags */}
                       {currentAsset.config && (
                           <div className="flex flex-wrap gap-2 pt-1">
                               {currentAsset.config.avatarName && (
                                   <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-900/30 text-indigo-300 border border-indigo-500/20">
                                       Avatar: {currentAsset.config.avatarName}
                                   </span>
                               )}
                               {currentAsset.config.tone && (
                                   <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-900/30 text-emerald-300 border border-emerald-500/20">
                                       Tone: {currentAsset.config.tone}
                                   </span>
                               )}
                               {/* Image Specific Tags */}
                               {currentAsset.config.aspectRatio && (
                                   <span className="text-[10px] px-2 py-0.5 rounded bg-orange-900/30 text-orange-300 border border-orange-500/20">
                                       {currentAsset.config.aspectRatio}
                                   </span>
                               )}
                               {currentAsset.config.language && (
                                   <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                                       {currentAsset.config.language}
                                   </span>
                               )}
                           </div>
                       )}
                   </div>
               </div>
          </div>
      )}

      {/* Version History - Remaining height */}
      <div className="h-1/3 border-t border-slate-800 bg-slate-900 flex flex-col flex-shrink-0">
        <div className="p-2 bg-slate-800/50 border-b border-slate-800 font-medium text-xs text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-3 h-3" /> Version History
        </div>
        <div className="overflow-y-auto flex-1 p-2 space-y-1.5 custom-scrollbar">
            {history.length > 0 ? (
                history.map((version, index) => {
                    const versionLabel = getVersionLabel(index, history.length);
                    const isCurrent = version.id === currentAsset?.id;
                    
                    return (
                        <div 
                            key={version.id} 
                            onClick={() => onRestore(version)}
                            className={`flex items-start justify-between p-2.5 rounded-md cursor-pointer transition-all border group ${isCurrent ? 'bg-indigo-900/10 border-indigo-500/30' : 'bg-slate-800/30 border-transparent hover:bg-slate-800 hover:border-slate-700'}`}
                        >
                            <div className="min-w-0 flex-1 mr-3">
                                <div className="flex justify-between items-baseline mb-0.5">
                                    <span className={`text-xs font-bold ${isCurrent ? 'text-indigo-400' : 'text-slate-300'}`}>
                                        {versionLabel}
                                    </span>
                                    <span className="text-[9px] text-slate-500 font-mono">
                                        {new Date(version.timestamp).toLocaleTimeString([], { hour: '2-digit', minute:'2-digit' })}
                                    </span>
                                </div>
                                <div className="text-[10px] text-slate-500 line-clamp-1 truncate opacity-70 mb-1.5">
                                    {version.prompt}
                                </div>
                                {/* Small Tags in History List to see Diff */}
                                {version.config && (
                                    <div className="flex flex-wrap gap-1">
                                        {version.mediaType === 'audio' && (
                                            <>
                                                {version.config.avatarName && <span className="text-[9px] px-1 rounded bg-indigo-900/20 text-indigo-300/80">{version.config.avatarName}</span>}
                                                {version.config.tone && <span className="text-[9px] px-1 rounded bg-emerald-900/20 text-emerald-300/80">{version.config.tone}</span>}
                                            </>
                                        )}
                                        {version.mediaType === 'image' && (
                                            <>
                                                 {version.config.aspectRatio && <span className="text-[9px] px-1 rounded bg-orange-900/20 text-orange-300/80">{version.config.aspectRatio}</span>}
                                                 {version.config.imageModel && version.config.imageModel.includes('pro') && <span className="text-[9px] px-1 rounded bg-purple-900/20 text-purple-300/80">Pro</span>}
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-col justify-center h-full pt-1 gap-1">
                                <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className={`h-6 w-6 p-0 ${isCurrent ? 'text-indigo-400' : 'text-slate-500 hover:text-indigo-400'}`}
                                    title="Restore"
                                >
                                    <ArrowLeft className="w-3 h-3" />
                                </Button>
                                <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    onClick={(e) => handleDelete(e, version)}
                                    className="h-6 w-6 p-0 text-slate-600 hover:text-red-400"
                                    title="Delete Version"
                                >
                                    <Trash2 className="w-3 h-3" />
                                </Button>
                            </div>
                        </div>
                    );
                })
            ) : (
                <div className="text-center p-8 text-slate-700 text-xs">
                    No history.
                </div>
            )}
        </div>
      </div>
    </div>
  );
};