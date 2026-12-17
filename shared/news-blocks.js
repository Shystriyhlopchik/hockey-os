export const sportColumns = {
  score: ['Хозяева', 'Счёт', 'Гости'],
  fixtures: ['Начало', 'Участники', 'Площадка'],
  standings: ['Место', 'Команда', 'Игры', 'Очки'],
  podium: ['Место', 'Участник', 'Дисциплина'],
};
export function toVkEmbedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^(?:www|m)\./, '');
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      !['vk.com', 'vk.ru', 'vkvideo.ru'].includes(host)
    ) {
      return null;
    }

    let oid = url.searchParams.get('oid');
    let id = url.searchParams.get('id');
    if (!oid || !id) {
      const match = url.pathname.match(/^\/(?:video|clip)(-?\d+)_(\d+)\/?$/);
      oid = match?.[1] ?? null;
      id = match?.[2] ?? null;
    }

    return oid && id && /^-?\d+$/.test(oid) && /^\d+$/.test(id)
      ? `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=2`
      : null;
  } catch {
    return null;
  }
}

export function isNewsLink(value) {
  if (typeof value !== 'string' || !/^https?:\/\/[^\s\\]+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}
export function isNewsImage(value) {
  return (
    typeof value === 'string' &&
    (/^\/uploads\/news\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(value) ||
      (/^https:\/\//i.test(value) && isNewsLink(value)))
  );
}
export function automaticLead(content) {
  return (
    content.description.trim() ||
    content.blocks.find((b) => b.type === 'text' && b.text.trim())?.text.trim() ||
    ''
  )
    .replace(/\s+/g, ' ')
    .slice(0, 240);
}
export function blockProblem(b) {
  switch (b.type) {
    case 'text':
    case 'heading':
    case 'quote':
      return b.text.trim() ? '' : 'Введите текст';
    case 'image':
      return isNewsImage(b.url) && b.alt.trim() ? '' : 'Добавьте изображение и его описание';
    case 'gallery':
      return b.images.length && b.images.every((p) => isNewsImage(p.url) && p.alt.trim())
        ? ''
        : 'Проверьте фотографии и описания';
    case 'video':
      return toVkEmbedUrl(b.url) ? '' : 'Укажите ссылку на ролик VK';
    case 'link':
      return isNewsLink(b.url) && b.label.trim() ? '' : 'Укажите ссылку и название';
    case 'list':
      if (
        b.sportLayout &&
        !b.items.every(
          (line) =>
            line.split('|').length === sportColumns[b.sportLayout].length &&
            line.split('|').every((c) => c.trim()),
        )
      )
        return 'Заполните все колонки';
      return b.items.length <= 100 && b.items.some((i) => i.trim())
        ? ''
        : 'Добавьте от 1 до 100 пунктов';
  }
}
