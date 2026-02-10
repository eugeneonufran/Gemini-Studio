import React, { useEffect, useState } from 'react';
import { Terminal, X, Trash2 } from 'lucide-react';
import { logService, LogEntry } from '../services/logService';

interface LogViewerProps {
  onClose?: () => void;
  className?: string;
}

export const LogViewer: React.FC<LogViewerProps> = ({ onClose, className = '' }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);

  useEffect(() => {
    setLogs(logService.getLogs());
    const unsubscribe = logService.subscribe((updatedLogs) => {
      setLogs(updatedLogs);
    });
    return unsubscribe;
  }, []);

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'success': return 'text-emerald-400';
      case 'warning': return 'text-amber-400';
      case 'error': return 'text-red-400';
      default: return 'text-slate-300';
    }
  };

  return (
    <div className={`bg-slate-900 border-t border-slate-800 flex flex-col ${className}`}>
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800/50 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <Terminal className="w-4 h-4" />
          <span>System Logs</span>
          <span className="bg-slate-700 text-slate-300 px-1.5 rounded-full text-[10px]">{logs.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => logService.clear()} 
            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors"
            title="Clear Logs"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button 
              onClick={onClose} 
              className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-1.5 font-mono text-xs">
        {logs.length === 0 ? (
          <div className="text-slate-600 italic opacity-50">Waiting for system events...</div>
        ) : (
          logs.map(log => (
            <div key={log.id} className="flex gap-3 hover:bg-slate-800/50 p-1 rounded -mx-1 px-1 transition-colors">
              <span className="text-slate-500 whitespace-nowrap">
                {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second:'2-digit' })}
              </span>
              <span className={`flex-1 break-all ${getLevelColor(log.level)}`}>
                {log.level === 'error' ? '❌ ' : ''}
                {log.level === 'success' ? '✅ ' : ''}
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};