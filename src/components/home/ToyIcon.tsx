import {
  Activity,
  AppWindow,
  BarChart3,
  BookOpen,
  Bot,
  Calculator,
  Calendar,
  CheckSquare,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Crown,
  Dices,
  FileText,
  Flame,
  Gamepad2,
  Grid3X3,
  Layers,
  MessageSquare,
  Music,
  Orbit,
  Palette,
  QrCode,
  Rocket,
  Timer,
  Type,
  Utensils,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';

/** Renders a lucide icon for known icon names, otherwise the value itself (an emoji). */
export function ToyIcon({ icon, size = 20, className = '' }: { icon: string; size?: number; className?: string }) {
  const key = icon.trim().toLowerCase();
  const props = { size, strokeWidth: 1.9, className };
  switch (key) {
    case 'file-text':
      return <FileText {...props} />;
    case 'crown':
      return <Crown {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'check-square':
      return <CheckSquare {...props} />;
    case 'calendar':
      return <Calendar {...props} />;
    case 'calculator':
      return <Calculator {...props} />;
    case 'cloud':
      return <Cloud {...props} />;
    case 'terminal':
      return <Code2 {...props} />;
    case 'utensils':
      return <Utensils {...props} />;
    case 'activity':
      return <Activity {...props} />;
    case 'message-square':
      return <MessageSquare {...props} />;
    case 'qr-code':
      return <QrCode {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'type':
      return <Type {...props} />;
    case 'bar-chart':
      return <BarChart3 {...props} />;
    case 'grid':
      return <Grid3X3 {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'book-open':
      return <BookOpen {...props} />;
    case 'dices':
      return <Dices {...props} />;
    case 'rocket':
      return <Rocket {...props} />;
    case 'app-window':
    case 'sparkles':
      return <AppWindow {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'orbit':
      return <Orbit {...props} />;
    case 'music':
      return <Music {...props} />;
    case 'bot':
      return <Bot {...props} />;
    case 'gamepad':
      return <Gamepad2 {...props} />;
    case 'palette':
      return <Palette {...props} />;
    case 'timer':
      return <Timer {...props} />;
    case 'cpu':
      return <Cpu {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'wrench':
      return <Wrench {...props} />;
    default:
      return (
        <span
          aria-hidden="true"
          className={`leading-none select-none ${className}`}
          style={{ fontSize: `${Math.round(size * 0.92)}px` }}
        >
          {icon || '⚡'}
        </span>
      );
  }
}
