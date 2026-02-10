import React, { useState } from 'react';
import { Upload, Save, User, Sparkles } from 'lucide-react';
import { Avatar } from '../types';
import { Button } from './Button';
import { PREBUILT_VOICES } from '../constants';
import { storageService } from '../services/storageService';

interface AvatarManagerProps {
  avatars: Avatar[];
  onSelect: (avatar: Avatar) => void;
  onAvatarCreated: () => void;
  selectedAvatarId?: string;
}

export const AvatarManager: React.FC<AvatarManagerProps> = ({ avatars, onSelect, onAvatarCreated, selectedAvatarId }) => {
  const [isCreating, setIsCreating] = useState(false);
  
  // New Avatar State
  const [newName, setNewName] = useState('');
  const [newStylePrompt, setNewStylePrompt] = useState('');
  const [newVoiceMapping, setNewVoiceMapping] = useState(PREBUILT_VOICES[0]);
  const [uploadingSample, setUploadingSample] = useState(false);

  const handleCreate = async () => {
    const id = `av_${Date.now()}`;
    const newAvatar: Avatar = {
      id,
      name: newName,
      description: newStylePrompt,
      voiceId: newVoiceMapping,
    };
    await storageService.saveAvatar(newAvatar);
    
    // Reset form
    setIsCreating(false);
    setNewName('');
    setNewStylePrompt('');
    
    // Trigger update in parent
    onAvatarCreated();
  };

  return (
    <div className="h-full flex flex-col bg-slate-900/50">
      <div className="p-4 border-b border-slate-800/50 flex justify-between items-center">
        <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            Voice Library
            </h3>
            <p className="text-[10px] text-slate-500">Google Pre-built & Custom Clones</p>
        </div>
        <Button size="sm" onClick={() => setIsCreating(!isCreating)} variant="secondary">
          {isCreating ? 'Cancel' : 'New Clone'}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {isCreating && (
            <div className="bg-slate-800 p-4 rounded-md mb-4 border border-indigo-500/50 shadow-lg shadow-indigo-900/10 space-y-3 animate-in fade-in slide-in-from-top-2">
                <div className="text-xs font-semibold text-indigo-300 uppercase tracking-wider mb-2">New Voice Clone</div>
                <input
                    type="text"
                    placeholder="Avatar Name (e.g. Corporate Joe)"
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 text-white"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                />
                <textarea
                    placeholder="Style Prompt (e.g. 'A deep-voiced narrator with a sarcastic tone')"
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm h-20 resize-none focus:ring-indigo-500 focus:border-indigo-500 text-white"
                    value={newStylePrompt}
                    onChange={e => setNewStylePrompt(e.target.value)}
                />
                
                <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">Clone Base:</span>
                    <select 
                    className="bg-slate-900 border border-slate-700 rounded p-1 text-slate-200"
                    value={newVoiceMapping}
                    onChange={e => setNewVoiceMapping(e.target.value)}
                    >
                        {PREBUILT_VOICES.map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                </div>

                <div className="border-2 border-dashed border-slate-700 rounded-md p-4 text-center cursor-pointer hover:border-indigo-500 hover:bg-slate-800/50 transition-all group">
                    <input type="file" className="hidden" id="voice-upload" onChange={() => setUploadingSample(true)} />
                    <label htmlFor="voice-upload" className="flex flex-col items-center gap-1 cursor-pointer">
                        <Upload className="w-5 h-5 text-slate-500 group-hover:text-indigo-400" />
                        <span className="text-xs text-slate-400 group-hover:text-slate-300">
                            {uploadingSample ? 'Sample Uploaded!' : 'Upload 10-30s Audio Sample'}
                        </span>
                    </label>
                </div>

                <Button className="w-full" onClick={handleCreate} disabled={!newName}>
                    <Save className="w-4 h-4 mr-2" />
                    Save Voice Profile
                </Button>
            </div>
        )}

        {avatars.length === 0 && (
            <div className="text-center p-8 text-slate-500 text-sm italic">
                No voice avatars found.
            </div>
        )}

        {avatars.map(avatar => {
            const isGoogle = avatar.id.startsWith('google_');
            return (
                <div 
                    key={avatar.id}
                    onClick={() => onSelect(avatar)}
                    className={`p-3 rounded border cursor-pointer transition-all hover:bg-slate-800 ${selectedAvatarId === avatar.id ? 'bg-indigo-900/20 border-indigo-500/50 shadow-md' : 'bg-slate-800/30 border-slate-700/50 hover:border-slate-600'}`}
                >
                    <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                             <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isGoogle ? 'bg-emerald-500/10 text-emerald-400' : 'bg-indigo-500/10 text-indigo-400'}`}>
                                {isGoogle ? <Sparkles className="w-4 h-4" /> : <User className="w-4 h-4" />}
                             </div>
                             <div>
                                <div className="font-medium text-slate-200 text-sm">{avatar.name}</div>
                                <div className="text-[10px] text-slate-500 uppercase tracking-wider">{isGoogle ? 'Google Pre-built' : 'Custom Clone'}</div>
                             </div>
                        </div>
                        {selectedAvatarId === avatar.id && (
                             <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></div>
                        )}
                    </div>
                    
                    <div className="text-xs text-slate-400 italic line-clamp-2 pl-10 border-l-2 border-slate-700">
                        "{avatar.description}"
                    </div>
                    
                    <div className="mt-2 flex items-center gap-2 pl-10">
                         <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/30 text-slate-500 font-mono">
                             ID: {avatar.voiceId}
                         </span>
                    </div>
                </div>
            )
        })}
      </div>
    </div>
  );
};