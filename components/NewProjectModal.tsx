import React, { useState, useEffect, useRef } from 'react';
import { X, Move } from 'lucide-react';
import { PLATFORMS, TONES } from '../constants';
import { Avatar, ProjectMetadata } from '../types';
import { Button } from './Button';
import { logService } from '../services/logService';

interface NewProjectModalProps {
  avatars: Avatar[];
  onClose: () => void;
  onSubmit: (data: Partial<ProjectMetadata>) => Promise<void>;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({ avatars, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [tone, setTone] = useState(TONES[0]);
  const [avatarId, setAvatarId] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Drag State
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Auto-select first avatar when available
  useEffect(() => {
    if (avatars.length > 0 && !avatarId) {
      setAvatarId(avatars[0].id);
    }
  }, [avatars]);

  // Drag Logic
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only drag if clicking the header
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragStart.x,
          y: e.clientY - dragStart.y
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
        await onSubmit({
            name,
            platform: platform as any,
            tone,
            primaryAvatarId: avatarId
        });
    } catch (e) {
        console.error("Error creating project", e);
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
      <div 
        className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      >
        <div 
            className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50 cursor-move"
            onMouseDown={handleMouseDown}
        >
          <h2 className="text-lg font-bold text-white flex items-center gap-2 select-none">
             Create New Project
          </h2>
          <div className="flex items-center gap-2">
            <Move className="w-4 h-4 text-slate-500" />
            <button onClick={onClose} disabled={isLoading} className="text-slate-400 hover:text-white transition-colors disabled:opacity-50">
                <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Project Name</label>
            <input 
              type="text" 
              required
              className="w-full bg-slate-800 border border-slate-700 rounded-md p-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50"
              placeholder="e.g. Q4 Marketing Campaign"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
              disabled={isLoading}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Target Platform</label>
              <select 
                className="w-full bg-slate-800 border border-slate-700 rounded-md p-2.5 text-white focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                value={platform}
                onChange={e => setPlatform(e.target.value)}
                disabled={isLoading}
              >
                {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Global Tone</label>
              <select 
                className="w-full bg-slate-800 border border-slate-700 rounded-md p-2.5 text-white focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                value={tone}
                onChange={e => setTone(e.target.value)}
                disabled={isLoading}
              >
                {TONES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div>
             <label className="block text-sm font-medium text-slate-300 mb-1">Primary Avatar</label>
             <select 
                className="w-full bg-slate-800 border border-slate-700 rounded-md p-2.5 text-white focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                value={avatarId}
                onChange={e => setAvatarId(e.target.value)}
                disabled={avatars.length === 0 || isLoading}
             >
                <option value="" disabled>-- Select Voice --</option>
                {avatars.map(a => <option key={a.id} value={a.id}>{a.name} ({a.voiceId})</option>)}
             </select>
             {avatars.length === 0 && <p className="text-xs text-amber-500 mt-1">No avatars loaded. Check logs.</p>}
          </div>

          <div className="pt-4 flex gap-3">
             <Button type="button" variant="ghost" className="flex-1" onClick={onClose} disabled={isLoading}>Cancel</Button>
             <Button type="submit" className="flex-1" disabled={!name || !avatarId || isLoading} isLoading={isLoading}>
                {isLoading ? 'Creating Project...' : 'Create Project'}
             </Button>
          </div>
        </form>
      </div>
    </div>
  );
};