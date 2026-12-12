import {
  Code2, Smartphone, Palette, Cpu, Github, Linkedin, Send, Twitter, Instagram, Dribbble, Youtube, Globe, Mail,
  Layers, Database, Server, PenTool, Rocket, Shield, BarChart3, Sparkles, Camera, MessageCircle, Briefcase, type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  code: Code2,
  smartphone: Smartphone,
  palette: Palette,
  cpu: Cpu,
  github: Github,
  linkedin: Linkedin,
  send: Send,
  telegram: Send,
  twitter: Twitter,
  x: Twitter,
  instagram: Instagram,
  dribbble: Dribbble,
  youtube: Youtube,
  globe: Globe,
  mail: Mail,
  layers: Layers,
  database: Database,
  server: Server,
  pen: PenTool,
  rocket: Rocket,
  shield: Shield,
  chart: BarChart3,
  sparkles: Sparkles,
  camera: Camera,
  message: MessageCircle,
  briefcase: Briefcase,
};
export const ICON_NAMES = Object.keys(ICONS);

export function Icon({ name, className, size = 20 }: { name: string; className?: string; size?: number }) {
  const C = ICONS[name] ?? Sparkles;
  return <C className={className} size={size} strokeWidth={1.9} aria-hidden />;
}
