import { BadRequestException } from '@nestjs/common';
import {
  blockProblem,
  isNewsImage,
  isNewsLink,
  sportColumns,
  toVkEmbedUrl,
  type NewsContentBlock,
  type StoryContent,
} from '../../../shared/news-blocks.js';
import { newsText } from './news-content';

function check(value: unknown, message = 'Проверьте блоки новости'): asserts value {
  if (!value) throw new BadRequestException(message);
}
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const field = (value: unknown, max: number) => newsText(value ?? '', 'Поле блока', 0, max);
function photo(item: unknown) {
  check(object(item));
  const url = field(item.url, 1000);
  check(!url || isNewsImage(url), 'Загрузите фото или укажите прямой HTTPS-адрес');
  return { url, alt: field(item.alt, 300), caption: field(item.caption, 500) };
}
function readBlock(item: unknown): NewsContentBlock {
  check(object(item));
  const type = item.type;
  switch (type) {
    case 'text':
    case 'heading':
      return { type, text: field(item.text, 50000) };
    case 'quote':
      return { type, text: field(item.text, 12000), author: field(item.author, 160) };
    case 'image':
      return { type, ...photo(item) };
    case 'gallery':
      check(
        Array.isArray(item.images) && item.images.length <= 30,
        'В галерее допускается до 30 фото',
      );
      return { type, images: item.images.map(photo) };
    case 'link': {
      const url = field(item.url, 1000);
      check(!url || isNewsLink(url), 'Укажите ссылку с http или https');
      return {
        type,
        url,
        label: field(item.label, 240),
        description: field(item.description, 700),
      };
    }
    case 'video': {
      const url = field(item.url, 1000);
      check(!url || toVkEmbedUrl(url), 'Проверьте ссылку на видео VK');
      return { type, url, caption: field(item.caption, 500) };
    }
    case 'list': {
      check(
        Array.isArray(item.items) && item.items.length <= 100,
        'В списке допускается до 100 строк',
      );
      check(
        item.sportLayout === undefined ||
          (typeof item.sportLayout === 'string' && Object.hasOwn(sportColumns, item.sportLayout)),
      );
      const sportLayout = item.sportLayout as keyof typeof sportColumns | undefined;
      const items = item.items.map((line) => field(line, 3000));
      return {
        type,
        items: sportLayout ? items : items.filter(Boolean),
        ...(sportLayout ? { sportLayout } : {}),
      };
    }
    default:
      throw new BadRequestException('Неизвестный тип блока');
  }
}

export function readStory(input: unknown): StoryContent {
  check(
    object(input) && Array.isArray(input.blocks) && input.blocks.length <= 60,
    'В новости допускается до 60 блоков',
  );
  const matchId = input.matchId ?? null;
  check(
    matchId === null ||
      (typeof matchId === 'number' &&
        Number.isSafeInteger(matchId) &&
        matchId > 0 &&
        matchId <= 2147483647),
    'Проверьте выбранный матч',
  );
  return {
    blocks: input.blocks.map(readBlock),
    description: field(input.description, 2000),
    invitation: field(input.invitation, 700),
    matchId,
    automaticLead: input.automaticLead === true,
  };
}
export function storyText(content: StoryContent) {
  const parts = content.blocks.flatMap((b) => {
    switch (b.type) {
      case 'list':
        return b.items;
      case 'image':
        return [b.caption || b.alt];
      case 'video':
        return [b.caption || b.url];
      case 'link':
        return [b.label, b.description ?? ''];
      case 'gallery':
        return b.images.map((p) => p.caption || p.alt);
      default:
        return [b.text];
    }
  });
  return [content.description, ...parts, content.invitation].filter(Boolean).join('\n\n');
}
export function storyImages(content: StoryContent) {
  return [
    ...new Set(
      content.blocks
        .flatMap((b) =>
          b.type === 'image' ? [b.url] : b.type === 'gallery' ? b.images.map((p) => p.url) : [],
        )
        .filter(Boolean),
    ),
  ];
}
export function validatePublication(
  content: StoryContent,
  excerpt: string,
  cover: string | null,
  allowMissingCover = false,
  allowShortLead = false,
) {
  check(cover || allowMissingCover, 'Добавьте обложку');
  check(allowShortLead || excerpt.trim().length >= 10, 'Введите анонс от 10 символов');
  check(content.blocks.length, 'Добавьте содержание новости');
  for (const [index, b] of content.blocks.entries()) {
    const problem = blockProblem(b);
    check(!problem, 'Блок ' + (index + 1) + ' · ' + problem);
  }
}

export function publicationDate(input: unknown) {
  check(
    typeof input === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input),
    'Проверьте дату и время по Москве',
  );
  const date = new Date(input + ':00+03:00');
  check(
    Number.isFinite(+date) && new Date(+date + 10800000).toISOString().slice(0, 16) === input,
    'Некорректная дата публикации',
  );
  return date;
}
