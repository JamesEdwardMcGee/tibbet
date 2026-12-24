import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '../lib/router';
import type { ToolMeta } from '../tools';

export function ToolHeader({ tool, children }: { tool: ToolMeta; children?: ReactNode }) {
  const Icon = tool.icon;
  return (
    <header className="tool-head">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} strokeWidth={2.4} aria-hidden="true" />
        The deck
      </Link>
      <div className="tool-head-row">
        <div className={`tool-head-icon tone-${tool.tone}`} aria-hidden="true">
          <Icon size={28} strokeWidth={2} />
        </div>
        <div className="tool-head-copy">
          <p className="eyebrow">{tool.kicker}</p>
          <h1>{tool.title}</h1>
          <p className="tool-sub">{tool.blurb}</p>
        </div>
      </div>
      {children}
    </header>
  );
}
