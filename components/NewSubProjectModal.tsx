import React, { useState, useEffect } from 'react';
import { X, Layers, Move } from 'lucide-react';
import { Button } from './Button';

interface NewSubProjectModalProps {
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}

export const NewSubProjectModal: React.FC<NewSubProjectModalProps> = ({ onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Drag State
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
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
    const handleMouseUp = () => setIsDragging(false);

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
    if (!name.trim()) return;

    setIsLoading(true);
    try {
        await onSubmit(name);
    } catch (e) {
        console.error("Failed to create subproject", e);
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
            <Layers className="w-5 h-5 text-indigo-400" />
            New SubProject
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
            <label className="block text-sm font-medium text-slate-300 mb-1">SubProject Name</label>
            <input 
              type="text" 
              required
              className="w-full bg-slate-800 border border-slate-700 rounded-md p-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="e.g. Scene 1, Intro, Marketing Assets"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
              disabled={isLoading}
            />
            <p className="text-xs text-slate-500 mt-2">
                SubProjects allow you to organize your generations into specific folders within the main project.
            </p>
          </div>

          <div className="pt-4 flex gap-3">
             <Button type="button" variant="ghost" className="flex-1" onClick={onClose} disabled={isLoading}>Cancel</Button>
             <Button type="submit" className="flex-1" disabled={!name.trim() || isLoading} isLoading={isLoading}>
                {isLoading ? 'Creating...' : 'Create'}
             </Button>
          </div>
        </form>
      </div>
    </div>
  );
};