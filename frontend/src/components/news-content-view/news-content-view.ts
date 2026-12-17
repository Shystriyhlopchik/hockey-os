import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import {
  type NewsContentBlock,
  sportColumns,
  toVkEmbedUrl,
} from '../../../../shared/news-blocks.js';

@Component({
  selector: 'app-news-content-view',
  templateUrl: './news-content-view.html',
  styleUrl: './news-content-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewsContentView {
  readonly blocks = input.required<readonly NewsContentBlock[]>();
  readonly invitation = input('');
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly players = linkedSignal({
    source: this.blocks,
    computation: () => new Map<number, SafeResourceUrl>(),
  });
  protected columns(block: NewsContentBlock) {
    const type = block.type === 'list' ? block.sportLayout : undefined;
    return type && Object.hasOwn(sportColumns, type) ? sportColumns[type] : null;
  }
  protected loadVideo(index: number, url: string) {
    const embed = toVkEmbedUrl(url);
    if (!embed) return;
    // Only the canonical VK player built from numeric IDs reaches the iframe.
    this.players.update((current) =>
      new Map(current).set(index, this.sanitizer.bypassSecurityTrustResourceUrl(embed)),
    );
  }
}
