import { Github, Shield, Info, FileText } from 'lucide-react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="border-t border-border bg-sidebar text-muted text-xs">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-accent/20 flex items-center justify-center">
            <span className="text-accent font-bold text-[10px]">A</span>
          </div>
          <span>© {new Date().getFullYear()} Arc Chatbot · Built on the Arc Network</span>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => onNavigate('about')} className="flex items-center gap-1 hover:text-text transition-colors">
            <Info size={12} /> About
          </button>
          <button onClick={() => onNavigate('terms')} className="flex items-center gap-1 hover:text-text transition-colors">
            <FileText size={12} /> Terms
          </button>
          <button onClick={() => onNavigate('privacy')} className="flex items-center gap-1 hover:text-text transition-colors">
            <Shield size={12} /> Privacy
          </button>
          <a
            href="https://github.com/ashram73/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:text-text transition-colors"
          >
            <Github size={12} /> GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
