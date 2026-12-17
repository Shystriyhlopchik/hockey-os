export type NewsContentBlock =
  | { type: 'text'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'image'; url: string; alt: string; caption?: string }
  | { type: 'gallery'; images: readonly NewsBlockImage[] }
  | { type: 'video'; url: string; caption?: string }
  | {
      type: 'list';
      items: readonly string[];
      sportLayout?: 'score' | 'fixtures' | 'standings' | 'podium';
    }
  | { type: 'quote'; text: string; author?: string }
  | { type: 'link'; url: string; label: string; description?: string };

export interface NewsBlockImage {
  url: string;
  alt: string;
  caption?: string;
}


export interface StoryContent {
  blocks:readonly NewsContentBlock[];
  description:string;
  invitation:string;
  matchId:number|null;
  automaticLead:boolean;
}
export const sportColumns: {
 score:readonly ['Хозяева','Счёт','Гости'];
 fixtures:readonly ['Начало','Участники','Площадка'];
 standings:readonly ['Место','Команда','Игры','Очки'];
 podium:readonly ['Место','Участник','Дисциплина'];
};
export function toVkEmbedUrl(raw:string):string|null;
export function isNewsImage(url:string):boolean;
export function isNewsLink(url:string):boolean;
export function blockProblem(block:NewsContentBlock):string;
export function automaticLead(content:Pick<StoryContent,'blocks'|'description'>):string;
