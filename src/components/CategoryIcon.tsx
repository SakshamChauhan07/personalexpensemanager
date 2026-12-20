import React from 'react';
import {
  BookOpen,
  Briefcase,
  Coffee,
  Compass,
  CreditCard,
  Gift,
  Heart,
  Home,
  Layers,
  LucideIcon,
  PenTool,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Briefcase,
  PenTool,
  TrendingUp,
  Home,
  Utensils,
  Compass,
  Heart,
  BookOpen,
  Coffee,
  Zap,
  ShoppingBag,
  CreditCard,
  Gift,
  Wallet,
  Layers,
  Sparkles,
  Tag,
};

export const AVAILABLE_ICON_NAMES = Object.keys(ICON_MAP);

export const CategoryIcon: React.FC<{
  name?: string;
  size?: number;
  strokeWidth?: number;
}> = ({ name, size = 16, strokeWidth = 1.7 }) => {
  const Icon = (name && ICON_MAP[name]) || Tag;
  return <Icon size={size} strokeWidth={strokeWidth} />;
};
