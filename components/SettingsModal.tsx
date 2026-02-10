import React, { useState, useEffect } from 'react';
import { X, Save, HardDrive, Sliders, Shield, Key, ExternalLink, Copy, Check, AlertCircle, Move } from 'lucide-react';
import { TONES } from '../constants';
import { AppSettings } from '../types';
import { Button } from './Button';
import { storageService } from '../services/storageService';
import { logService } from '../services/logService';

interface SettingsModalProps {
  onClose: () => void;
  onSave: (settings: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, onSave }) => {
  const [rootFolder, setRootFolder] = useState('');
  const [defaultTone, setDefaultTone] = useState(TONES[0]);
  const [autoSaveLogs, setAutoSaveLogs] = useState(true);
  const [googleClientId, setGoogleClientId] = useState('');
  const [origin, setOrigin] = useState('');
  
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [copiedClientId, setCopiedClientId] = useState(false);

  // Drag State
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const current = storageService.getSettings();
    setRootFolder(current.driveRootFolder);
    setDefaultTone(current.defaultTone);
    setAutoSaveLogs(current.autoSaveLogs);
    setGoogleClientId(current.googleClientId || '');
    setOrigin(window.location.origin);
  }, []);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const currentSettings = storageService.getSettings();
    const idChanged = googleClientId !== currentSettings.googleClientId;

    onSave({
      driveRootFolder: rootFolder,
      defaultTone: defaultTone,
      autoSaveLogs: autoSaveLogs,
      googleClientId: googleClientId
    });
    
    onClose();

    if (idChanged) {
       logService.add("Client ID updated. Please manually refresh the page for changes to take effect.", 'warning');
    }
  };

  const copyOrigin = () => {
    navigator.clipboard.writeText(origin);
    setCopiedOrigin(true);
    setTimeout(() => setCopiedOrigin(false), 2000);
  };

  const copyClientId = () => {
    navigator.clipboard.writeText(googleClientId);
    setCopiedClientId(true);
    setTimeout(() => setCopiedClientId(false), 2000);
  };
  
  const isPreviewEnv = !origin || origin === 'null' || origin.startsWith('file') || origin.startsWith('blob');

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
      <div 
        className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      >
        <div 
            className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50 cursor-move"
            onMouseDown={handleMouseDown}
        >
          <h2 className="text-lg font-bold text-white flex items-center gap-2 select-none">
            <Sliders className="w-5 h-5 text-indigo-400" />
            Studio Settings
          </h2>
          <div className="flex items-center gap-2">
            <Move className="w-4 h-4 text-slate-500" />
            <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          
          <div className="space-y-4">
              <div className="flex items-start gap-4 p-4 bg-slate-800/30 rounded-lg border border-slate-800">
                  <div className="p-2 bg-indigo-500/10 rounded-lg">
                      <Key className="w-6 h-6 text-indigo-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                          <label className="block text-sm font-medium text-slate-200">Google Client ID</label>
                          <a 
                            href="https://console.cloud.google.com/apis/credentials" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-[10px] flex items-center gap-1 text-indigo-400 hover:text-indigo-300 hover:underline"
                          >
                              Get Credentials <ExternalLink className="w-3 h-3" />
                          </a>
                      </div>
                      
                      <div className="relative mb-3">
                          <input 
                              type="text" 
                              className="w-full bg-slate-900 border border-slate-700 rounded-md py-2.5 pl-2.5 pr-10 text-white font-mono text-xs focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder-slate-600"
                              placeholder="xxxxxxxx-xxxxxxxx.apps.googleusercontent.com"
                              value={googleClientId}
                              onChange={e => setGoogleClientId(e.target.value)}
                          />
                          <button 
                            type="button"
                            onClick={copyClientId}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                            title="Copy Client ID"
                          >
                            {copiedClientId ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                          </button>
                      </div>

                      <div className="bg-slate-900/50 p-2 rounded border border-slate-700/50">
                          <p className="text-[10px] text-slate-400 mb-1">
                              Add this URL to <b>Authorized JavaScript origins</b> in Google Cloud:
                          </p>
                          <div className="flex items-center gap-2">
                              <code className="text-xs font-mono text-emerald-400 bg-slate-800 px-2 py-1.5 rounded flex-1 truncate border border-slate-700/50">
                                  {origin}
                              </code>
                              <Button 
                                type="button" 
                                size="sm"
                                variant="secondary"
                                onClick={copyOrigin}
                                className="h-7 text-[10px] px-2.5 flex-shrink-0"
                                title="Copy to clipboard"
                              >
                                  {copiedOrigin ? <Check className="w-3 h-3 mr-1 text-emerald-500" /> : <Copy className="w-3 h-3 mr-1" />}
                                  {copiedOrigin ? 'Copied' : 'Copy'}
                              </Button>
                          </div>
                      </div>
                      
                      {isPreviewEnv && (
                        <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/30 rounded text-amber-200/90 text-xs leading-relaxed animate-in fade-in">
                            <div className="font-bold flex items-center gap-1.5 mb-1 text-amber-300">
                                <AlertCircle className="w-3.5 h-3.5"/> Preview Environment Detected
                            </div>
                            Google Sign-In will <b>fail</b> here because this preview window lacks a stable domain. 
                            <div className="mt-1.5 pt-1.5 border-t border-amber-500/20">
                                <strong>Solution:</strong> Click the "Open in New Tab" button in your editor to get a real URL, or deploy the app.
                            </div>
                        </div>
                      )}
                  </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-slate-800/30 rounded-lg border border-slate-800">
                  <div className="p-2 bg-blue-500/10 rounded-lg">
                      <HardDrive className="w-6 h-6 text-blue-400" />
                  </div>
                  <div className="flex-1">
                      <label className="block text-sm font-medium text-slate-200 mb-1">Google Drive Root Path</label>
                      <p className="text-xs text-slate-500 mb-2">The master directory name in your Drive.</p>
                      <input 
                          type="text" 
                          required
                          className="w-full bg-slate-900 border border-slate-700 rounded-md p-2.5 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                          value={rootFolder}
                          onChange={e => setRootFolder(e.target.value)}
                      />
                  </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-slate-800/30 rounded-lg border border-slate-800">
                  <div className="p-2 bg-emerald-500/10 rounded-lg">
                      <Sliders className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div className="flex-1">
                      <label className="block text-sm font-medium text-slate-200 mb-1">Default Tone Preference</label>
                      <select 
                          className="w-full bg-slate-900 border border-slate-700 rounded-md p-2.5 text-white focus:ring-2 focus:ring-indigo-500"
                          value={defaultTone}
                          onChange={e => setDefaultTone(e.target.value)}
                      >
                          {TONES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                  </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-slate-800/30 rounded-lg border border-slate-800">
                  <div className="p-2 bg-slate-500/10 rounded-lg">
                      <Shield className="w-6 h-6 text-slate-400" />
                  </div>
                  <div className="flex-1 flex items-center justify-between">
                      <div>
                          <label className="block text-sm font-medium text-slate-200">Persist System Logs</label>
                          <p className="text-xs text-slate-500">Automatically save generation logs to local storage.</p>
                      </div>
                      <div className="relative inline-block w-10 h-6 align-middle select-none">
                          <input 
                              type="checkbox" 
                              checked={autoSaveLogs}
                              onChange={e => setAutoSaveLogs(e.target.checked)}
                              className="absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer checked:right-0 checked:bg-indigo-500 transition-all duration-300"
                          />
                          <span className="block overflow-hidden h-6 rounded-full bg-slate-900 border border-slate-600 cursor-pointer"></span>
                      </div>
                  </div>
              </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
             <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
             <Button type="submit">
                 <Save className="w-4 h-4 mr-2" />
                 Save Settings
             </Button>
          </div>
        </form>
      </div>
    </div>
  );
};