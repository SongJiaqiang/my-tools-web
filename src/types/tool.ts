import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type Locale = 'zh' | 'en';

export type ToolCategoryId =
  | 'crypto'
  | 'converter'
  | 'web'
  | 'images'
  | 'development'
  | 'network'
  | 'math'
  | 'measurement'
  | 'text'
  | 'data';

export interface LocalizedText {
  en: string;
  zh: string;
}

export interface ToolDefinition {
  id: string;
  slug: string;
  category: ToolCategoryId;
  name: LocalizedText;
  description: LocalizedText;
  keywords: string[];
  icon: LucideIcon;
  component: ComponentType;
  isNew?: boolean;
}

export interface CategoryMeta {
  id: ToolCategoryId;
  label: LocalizedText;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'crypto', label: { en: 'Crypto', zh: '加密' } },
  { id: 'converter', label: { en: 'Converter', zh: '转换器' } },
  { id: 'web', label: { en: 'Web', zh: 'Web' } },
  { id: 'images', label: { en: 'Images & Videos', zh: '图像与视频' } },
  { id: 'development', label: { en: 'Development', zh: '开发' } },
  { id: 'network', label: { en: 'Network', zh: '网络' } },
  { id: 'math', label: { en: 'Math', zh: '数学' } },
  { id: 'measurement', label: { en: 'Measurement', zh: '测量' } },
  { id: 'text', label: { en: 'Text', zh: '文本' } },
  { id: 'data', label: { en: 'Data', zh: '数据' } },
];
