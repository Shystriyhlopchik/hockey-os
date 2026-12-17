import { type NewsContentBlock, sportColumns as formats } from '../../../../shared/news-blocks.js';
import type { NewsItem } from '../../core/models/league';
import { nowMsk } from './news-publication';

export type Kind = NewsContentBlock['type'];
export type Photo = { url: string; alt: string; caption?: string };
export type Layout = keyof typeof formats;
export const sporting: Record<string, Layout> = {
  'Результат матча': 'score',
  'Итоги тура': 'score',
  'Расписание игр': 'fixtures',
  Расписание: 'fixtures',
  'Турнирная таблица': 'standings',
  Призёры: 'podium',
  'Итоги соревнований': 'podium',
};
export type Row = {
  type: Kind;
  sportLayout?: Layout;
  text: string;
  url: string;
  caption: string;
  alt: string;
  items: string[];
  images: Photo[];
  author: string;
  label: string;
  description: string;
  folded: boolean;
};
export interface Draft {
  id: string;
  title: string;
  category: string;
  publishedAt: string;
  publicationTime: string;
  imageUrl: string;
  lead: string;
  description: string;
  invitation: string;
  eventId: string;
  status: 'draft' | 'published';
  isFeatured: boolean;
  featuredOrder: number;
  blocks: Row[];
}
export const kinds: Record<Kind, string> = {
  text: 'Текст',
  heading: 'Подзаголовок',
  image: 'Фото',
  gallery: 'Галерея',
  video: 'Видео VK',
  list: 'Список',
  quote: 'Цитата',
  link: 'Ссылка',
};
export const templates: Record<string, Kind[]> = {
  Новость: ['text'],
  'Результат матча': ['heading', 'text', 'list', 'gallery'],
  'Итоги соревнований': ['text', 'heading', 'list', 'gallery'],
  Анонс: ['text', 'list', 'link'],
  Фоторепортаж: ['text', 'gallery'],
  Трансляция: ['text', 'video'],
  'Итоги тура': ['heading', 'list', 'text', 'gallery'],
  'Расписание игр': ['heading', 'list'],
};
export function slug(s: string) {
  const latin = 'a b v g d e e zh z i y k l m n o p r s t u f h ts ch sh sch _ y _ e yu ya'.split(
    ' ',
  );
  return Array.from(s.toLowerCase(), (c) => {
    const i = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'.indexOf(c);
    return i < 0 ? c : latin[i] === '_' ? '' : latin[i];
  })
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 150)
    .replace(/^-|-$/g, '');
}
export function row(type: Kind): Row {
  return {
    type,
    text: '',
    url: '',
    alt: '',
    caption: '',
    items: [],
    images: [],
    author: '',
    label: '',
    description: '',
    folded: false,
  };
}
export function packed(b: Row): NewsContentBlock {
  const { type, text, url, alt, caption, author, label, description, items, images } = b;
  switch (type) {
    case 'heading':
    case 'text':
      return { type, text };
    case 'quote':
      return { type, text, author };
    case 'video':
      return { type, url, caption };
    case 'image':
      return { type, url, alt, caption };
    case 'gallery':
      return { type, images };
    case 'link':
      return { type, url, label, description };
    case 'list':
      return { type, items, ...(b.sportLayout ? { sportLayout: b.sportLayout } : {}) };
  }
}
export function blank(): Draft {
  return {
    id: '',
    title: '',
    category: 'Новости',
    publishedAt: nowMsk().slice(0, 10),
    publicationTime: nowMsk().slice(11),
    imageUrl: '',
    lead: '',
    description: '',
    invitation: '',
    eventId: '',
    status: 'draft',
    isFeatured: false,
    featuredOrder: 0,
    blocks: [row('text')],
  };
}

export function unpack(s: NewsItem): Draft {
  const stamp = s.publishedAt
    ? new Date(Date.parse(s.publishedAt) + 10800000).toISOString()
    : nowMsk();
  const content = s.content;
  const blocks = content?.blocks ?? [{ type: 'text' as const, text: s.body }];
  return {
    id: s.slug,
    title: s.title,
    category: s.category,
    publishedAt: stamp.slice(0, 10),
    publicationTime: stamp.slice(11, 16),
    imageUrl: s.coverUrl ?? '',
    lead: content?.automaticLead ? '' : s.excerpt,
    description: content?.description ?? '',
    invitation: content?.invitation ?? '',
    eventId: content?.matchId?.toString() ?? '',
    status: s.published ? 'published' : 'draft',
    isFeatured: s.featuredOrder != null,
    featuredOrder: s.featuredOrder ?? 0,
    blocks: blocks.map((b) => ({ ...row(b.type), ...structuredClone(b) }) as Row),
  };
}
export function storyRequest(d: Draft, status: Draft['status'], version?: string) {
  return {
    title: d.title.trim(),
    category: d.category.trim() || 'Новости',
    slug: d.id.trim(),
    excerpt: d.lead.trim(),
    coverUrl: d.imageUrl.trim() || null,
    published: status === 'published',
    publishMsk: d.publishedAt + 'T' + d.publicationTime,
    featuredOrder: d.isFeatured ? d.featuredOrder : null,
    expectedUpdatedAt: version,
    content: {
      description: d.description,
      invitation: d.invitation,
      matchId: d.eventId ? Number(d.eventId) : null,
      automaticLead: !d.lead.trim(),
      blocks: d.blocks.map(packed),
    },
  };
}
