import {
  ArrowRight, ArrowUpRight, Briefcase, Check, Cloud, Code2, Database, Dribbble, Gauge,
  Github, Globe, GraduationCap, Layers, Linkedin, Mail, MapPin, Palette, Printer,
  Quote, Rocket, Search, Send, Server, Sparkles, Star, Terminal, Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import type { IconName } from '@/types';

/**
 * Explicit registry instead of dynamic imports: tree-shakes to the icons that
 * are used, and an unknown name from content falls back instead of crashing.
 */
const iconMap: Record<IconName, LucideIcon> = {
  'arrow-right': ArrowRight,
  'arrow-up-right': ArrowUpRight,
  briefcase: Briefcase,
  check: Check,
  cloud: Cloud,
  code: Code2,
  database: Database,
  dribbble: Dribbble,
  gauge: Gauge,
  github: Github,
  globe: Globe,
  graduation: GraduationCap,
  layers: Layers,
  linkedin: Linkedin,
  mail: Mail,
  'map-pin': MapPin,
  palette: Palette,
  printer: Printer,
  quote: Quote,
  rocket: Rocket,
  search: Search,
  send: Send,
  server: Server,
  sparkles: Sparkles,
  star: Star,
  terminal: Terminal,
  zap: Zap,
};

interface IconProps {
  readonly name: IconName | string;
  readonly className?: string;
  readonly strokeWidth?: number;
}

/** Decorative icon: always aria-hidden, always labelled by its context. */
export function Icon({ name, className, strokeWidth = 1.75 }: IconProps) {
  const Glyph = iconMap[name as IconName] ?? Sparkles;
  return <Glyph aria-hidden className={className} strokeWidth={strokeWidth} focusable="false" />;
}
