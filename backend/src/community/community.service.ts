import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { officialKey } from '../../../shared/protocol-details.js';
import { AppService } from '../app.service';
import { GalleryItem, Match, Official, Tournament } from '../entities';
import { lockImageChanges } from '../media/media-lock';
import { MediaService, type ImageChange, type ImageUpload } from '../media/media.service';
import type { Actor } from '../security';
import { externalLink, label, officialRoles } from './community';

@Injectable()
export class CommunityService {
  constructor(
    private readonly app: AppService,
    private readonly images: MediaService,
  ) {}

  async createOfficial(actor: Actor, input: any) {
    const name = label(input?.name, 200);
    if (!/^\p{L}[\p{L}\p{M}.'’ -]* \p{L}[\p{L}\p{M}.'’ -]*$/u.test(name))
      throw new BadRequestException('Укажите фамилию и имя');
    const roles = officialRoles(input.roles),
      nameKey = officialKey(name);
    return this.app.db.transaction(async (m) => {
      let tournamentId: null | number = null;
      if (!['community_admin', 'superuser'].includes(actor.role)) {
        if (!Number.isSafeInteger(input.tournamentId))
          throw new BadRequestException('Укажите турнир');
        await this.app.scope(actor, input.tournamentId, false, m);
        tournamentId = input.tournamentId;
      }
      if (await m.existsBy(Official, { nameKey }))
        throw new ConflictException('Такой профиль уже есть. Проверьте справочник и архив судей');
      const person = await m.save(Official, m.create(Official, { name, roles, nameKey }));
      await this.app.audit(actor, 'create', 'official', person.id, tournamentId, { name }, m);
      return { id: person.id, name, roles, active: person.active };
    });
  }

  async updateOfficial(actor: Actor, id: number, input: any) {
    this.app.global(actor);
    const roles = officialRoles(input?.roles);
    if (typeof input.active !== 'boolean') throw new BadRequestException('Укажите статус');
    return this.app.db.transaction(async (m) => {
      const person = await this.app.entity(Official, id, m);
      await m.update(Official, id, { roles, active: input.active });
      await this.app.audit(
        actor,
        'update',
        'official',
        id,
        null,
        { name: person.name, roles, active: input.active },
        m,
      );
      return { id };
    });
  }

  async broadcast(actor: Actor, id: number, input: any) {
    const broadcastUrl = externalLink(input?.url, 'video');
    return this.app.db.transaction(async (m) => {
      const match = await m.findOne(Match, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!match) throw new NotFoundException('Матч не найден');
      await this.app.scope(actor, match.tournamentId, false, m);
      const tournament = await this.app.entity(Tournament, match.tournamentId, m);
      if (tournament.status === 'draft' || match.status === 'cancelled')
        throw new ConflictException('Матч недоступен');
      if (match.broadcastUrl !== input.expectedUrl)
        throw new ConflictException('Ссылка уже изменена. Обновите страницу');
      await m.update(Match, id, { broadcastUrl });
      await this.app.audit(
        actor,
        'broadcast',
        'match',
        id,
        match.tournamentId,
        { linked: !!broadcastUrl },
        m,
      );
      return { broadcastUrl };
    });
  }

  async gallery(kind: string, page: number) {
    if (
      !['photo', 'video'].includes(kind) ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 100000
    )
      throw new BadRequestException('Проверьте раздел и номер страницы');
    const limit = 12;
    const [items, total] = await this.app.db.manager.findAndCount(GalleryItem, {
      where: { kind },
      order: { id: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });
    return { items, total, page, limit };
  }

  private async lockedItem(m: EntityManager, id: number, expected: unknown) {
    const item = await m.findOne(GalleryItem, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!item) throw new NotFoundException('Материал удалён');
    if (item.updatedAt.toISOString() !== expected)
      throw new ConflictException('Материал уже изменён. Обновите страницу');
    return item;
  }

  async saveItem(actor: Actor, input: any, file?: ImageUpload, id?: number) {
    this.app.global(actor);
    const title = label(input?.title);
    if (!['photo', 'video'].includes(input.kind))
      throw new BadRequestException('Укажите тип материала');
    const videoUrl = input.kind === 'video' ? externalLink(input.videoUrl, 'video', true) : '';
    let image: ImageChange | null = null;
    try {
      const result = await this.app.db.transaction(async (m) => {
        await lockImageChanges(m);
        const item =
          id !== undefined
            ? await this.lockedItem(m, id, input.updatedAt)
            : m.create(GalleryItem, { kind: input.kind, photoUrl: null });
        if (item.kind !== input.kind)
          throw new BadRequestException('Нельзя изменить тип публикации');
        image = await this.images.prepare('gallery', item.photoUrl, input, file);
        if (image) item.photoUrl = image.url;
        if (!item.photoUrl && item.kind === 'photo')
          throw new BadRequestException('Выберите фотографию');
        item.title = title;
        item.videoUrl = videoUrl;
        await m.save(item);
        await this.app.audit(
          actor,
          id ? 'update' : 'create',
          'gallery',
          item.id,
          null,
          { title },
          m,
        );
        return item;
      });
      await this.images.retire('gallery', image);
      return result;
    } catch (error) {
      await this.images.discard(image);
      throw error;
    }
  }

  async removeItem(actor: Actor, id: number, expected: unknown) {
    this.app.global(actor);
    const previous = await this.app.db.transaction(async (m) => {
      await lockImageChanges(m);
      const item = await this.lockedItem(m, id, expected);
      await m.delete(GalleryItem, id);
      await this.app.audit(actor, 'delete', 'gallery', id, null, { title: item.title }, m);
      return item.photoUrl;
    });
    await this.images.retire('gallery', { previous, url: null });
    return { id };
  }
}
