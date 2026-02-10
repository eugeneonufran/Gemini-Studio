import React, { useState, useEffect } from 'react';
import { Folder, Plus, Layout, RefreshCw, Trash2, FolderPlus, Layers, ChevronDown, ChevronRight, FolderOpen } from 'lucide-react';
import { ProjectMetadata, Project, SubProject } from '../types';
import { storageService } from '../services/storageService';
import { Button } from './Button';

interface ProjectListProps {
  onSelectProject: (id: string) => void;
  onSelectSubProject: (subProject: SubProject) => void;
  onDeleteProject: (id: string) => Promise<void>;
  onCreateSubProject: (projectId: string) => void;
  activeProjectId?: string;
  activeSubProjectId?: string;
  currentProject?: Project | null;
  onCreateNew: () => void;
}

export const ProjectList: React.FC<ProjectListProps> = ({ 
  onSelectProject, 
  onSelectSubProject,
  onDeleteProject, 
  onCreateSubProject, 
  activeProjectId, 
  activeSubProjectId,
  currentProject,
  onCreateNew 
}) => {
  const [projects, setProjects] = useState<ProjectMetadata[]>([]);
  const [loading, setLoading] = useState(false);

  const loadProjects = async () => {
    setLoading(true);
    const list = await storageService.scanProjects();
    setProjects(list);
    setLoading(false);
  };

  useEffect(() => {
    let isMounted = true;
    let timeoutId: any = null;

    const loop = async () => {
      if (!isMounted) return;
      
      await loadProjects();
      
      // Schedule next poll only after current one finishes
      if (isMounted) {
        timeoutId = setTimeout(loop, 5000);
      }
    };

    loop();

    return () => {
      isMounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const handleDelete = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete "${name}"? This cannot be undone.`)) {
        await onDeleteProject(id);
        loadProjects();
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50">
      <div className="p-4 pb-2 border-b border-slate-800/50">
        <Button className="w-full mb-4" onClick={onCreateNew}>
            <Plus className="w-4 h-4 mr-2" /> New Project
        </Button>
        <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Recent Projects</span>
            <button onClick={loadProjects} disabled={loading} className="hover:text-white transition-colors">
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto px-2 space-y-1 py-2 custom-scrollbar">
        {projects.map(p => {
            const isActive = activeProjectId === p.id;
            // Use the passed currentProject if it matches this list item, otherwise we only have metadata
            const subProjects = (isActive && currentProject) ? currentProject.subProjects : [];

            return (
            <div key={p.id} className="mb-1">
                {/* Project Item */}
                <div
                    onClick={() => onSelectProject(p.id)}
                    className={`w-full text-left p-2.5 rounded-md transition-all flex items-start gap-3 group cursor-pointer border border-transparent ${isActive ? 'bg-slate-800 border-slate-700' : 'hover:bg-slate-800/50 hover:border-slate-800'}`}
                >
                    <div className={`mt-0.5 ${isActive ? 'text-indigo-400' : 'text-slate-600 group-hover:text-slate-500'}`}>
                        {isActive ? <FolderOpen className="w-5 h-5" /> : <Folder className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex justify-between items-start">
                            <div className={`font-medium truncate text-sm ${isActive ? 'text-indigo-100' : 'text-slate-300'}`}>
                                {p.name}
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onCreateSubProject(p.id);
                                    }}
                                    className="text-slate-500 hover:text-indigo-300 p-1 rounded transition-colors"
                                    title="Add SubProject"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                    onClick={(e) => handleDelete(p.id, p.name, e)}
                                    className="text-slate-500 hover:text-red-400 p-1 rounded transition-colors"
                                    title="Delete Project"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] opacity-40 text-slate-400">
                                {new Date(p.createdAt).toLocaleDateString()}
                            </span>
                        </div>
                    </div>
                </div>

                {/* SubProjects Tree */}
                {isActive && (
                    <div className="ml-4 pl-3 border-l border-slate-700/50 mt-1 space-y-0.5 animate-in slide-in-from-left-2 fade-in duration-200">
                        {subProjects && subProjects.map(sub => (
                            <div 
                                key={sub.id}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectSubProject(sub);
                                }}
                                className={`group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer text-xs font-medium transition-colors ${activeSubProjectId === sub.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                            >
                                <Layers className={`w-3.5 h-3.5 ${activeSubProjectId === sub.id ? 'text-indigo-400' : 'text-slate-600 group-hover:text-slate-500'}`} />
                                <span className="truncate">{sub.name}</span>
                            </div>
                        ))}
                        <button 
                             onClick={(e) => {
                                e.stopPropagation();
                                onCreateSubProject(p.id);
                            }}
                            className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-slate-500 hover:text-indigo-400 hover:bg-slate-800/30 transition-colors"
                        >
                            <Plus className="w-3 h-3" /> New Scene
                        </button>
                    </div>
                )}
            </div>
        )})}
        {projects.length === 0 && !loading && (
            <div className="text-center p-8 text-slate-600 text-sm">
                No projects found.
            </div>
        )}
      </div>
    </div>
  );
};