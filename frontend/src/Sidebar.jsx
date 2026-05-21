import { useState } from 'react';
import { Plus, MessageSquare, Trash2, Pencil, Check, X, LogOut, Wallet, Menu } from 'lucide-react';
import { shortAddress } from './wallet';

export default function Sidebar({
  conversations, activeId, onNew, onSelect, onDelete, onRename,
  address, onDisconnect, collapsed, onToggleCollapse,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  function startEdit(c) { setEditingId(c.id); setEditText(c.title); }
  function commitEdit() {
    if (editText.trim()) onRename(editingId, editText.trim());
    setEditingId(null);
  }

  if (collapsed) {
    return (
      <div className="w-14 bg-sidebar flex flex-col items-center py-3 gap-3 border-r border-border">
        <button onClick={onToggleCollapse} className="p-2 hover:bg-white/5 rounded-lg" title="Open sidebar">
          <Menu size={20} />
        </button>
        <button onClick={onNew} className="p-2 hover:bg-white/5 rounded-lg" title="New chat">
          <Plus size={20} />
        </button>
      </div>
    );
  }

  return (
    <div className="w-64 bg-sidebar flex flex-col border-r border-border">
      <div className="p-3 flex items-center justify-between">
        <button onClick={onToggleCollapse} className="p-2 hover:bg-white/5 rounded-lg" title="Collapse">
          <Menu size={18} />
        </button>
        <button onClick={onNew} className="p-2 hover:bg-white/5 rounded-lg flex items-center gap-2 text-sm" title="New chat">
          <Plus size={18} /> New chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2">
        <div className="text-xs text-muted px-2 py-2 uppercase tracking-wider">Chats</div>
        {conversations.length === 0 && (
          <div className="text-sm text-muted px-2 py-3">No conversations yet</div>
        )}
        <ul className="space-y-0.5">
          {conversations.map((c) => (
            <li
              key={c.id}
              className={`group flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer text-sm ${
                activeId === c.id ? 'bg-white/10' : 'hover:bg-white/5'
              }`}
              onClick={() => editingId !== c.id && onSelect(c.id)}
            >
              <MessageSquare size={14} className="shrink-0 text-muted" />
              {editingId === c.id ? (
                <input
                  className="flex-1 bg-transparent text-sm outline-none border-b border-white/20"
                  value={editText}
                  autoFocus
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                />
              ) : (
                <span className="flex-1 truncate">{c.title}</span>
              )}
              {editingId === c.id ? (
                <>
                  <button onClick={(e) => { e.stopPropagation(); commitEdit(); }} className="opacity-80 hover:opacity-100">
                    <Check size={14} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); setEditingId(null); }} className="opacity-80 hover:opacity-100">
                    <X size={14} />
                  </button>
                </>
              ) : (
                <div className="opacity-0 group-hover:opacity-100 flex gap-1">
                  <button onClick={(e) => { e.stopPropagation(); startEdit(c); }} className="p-1 hover:bg-white/10 rounded" title="Rename">
                    <Pencil size={12} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); if (confirm('Delete this conversation?')) onDelete(c.id); }} className="p-1 hover:bg-white/10 rounded" title="Delete">
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2 px-2 py-2 rounded-lg bg-white/5">
          <Wallet size={16} className="text-accent" />
          <span className="text-sm flex-1 truncate" title={address}>{shortAddress(address)}</span>
          <button onClick={onDisconnect} className="p-1 hover:bg-white/10 rounded" title="Disconnect">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
