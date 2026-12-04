import { Arena } from '../../components/arena-showcase/arena';

// Replace the demo photos in public/arena and update their captions/credits here.
export const HOME_ARENA: Arena = {
  name: 'ТК «Новое Поколение»',
  subtitle: 'Стадион «Спартак» · Чебоксары',
  address: 'Чебоксары, ул. Гагарина, 40',
  addressSourceUrl: 'https://kst.fhr.ru/arenas/ktk-novoe-pokolenie-audo-ssh-spartak-411233/',
  venueAliases: [
    'Новое Поколение',
    'ТК «Новое Поколение»',
    'КТК «Новое Поколение»',
    'ТК «Новое Поколение» стадион «Спартак»',
    'Каток «Новое Поколение»',
    'Ледовая арена «Спартак»',
  ],
  photoNotice: 'Временные фотографии · не снимки этой арены',
  photos: [
    {
      src: '/arena/hockey-ice.jpg',
      alt: 'Хоккеист на льду во время игры — временная иллюстрация',
      caption: 'Игра начинается на льду',
      credit: 'Tony Schnagl / Pexels',
      creditUrl: 'https://www.pexels.com/photo/a-person-ice-skating-on-ice-rink-6468935/',
    },
    {
      src: '/arena/hockey-game.jpg',
      alt: 'Хоккейный матч на крытом катке — временная иллюстрация',
      caption: 'Каждая смена имеет значение',
      credit: 'Tony Schnagl / Pexels',
      creditUrl: 'https://www.pexels.com/photo/a-person-playing-hockey-at-an-ice-rink-6468723/',
    },
    {
      src: '/arena/hockey-team.jpg',
      alt: 'Хоккеисты на ледовой площадке — временная иллюстрация',
      caption: 'Команда. Лёд. Характер.',
      credit: 'Tony Schnagl / Pexels',
      creditUrl:
        'https://www.pexels.com/photo/ice-hockey-players-practicing-on-hockey-rink-6468610/',
    },
  ],
  entrance: 'Вход для зрителей уточняйте у администрации арены. Приходите за 15–20 минут до игры.',
  parking: 'Заложите время на парковку. Условия въезда уточните у администрации арены.',
};
