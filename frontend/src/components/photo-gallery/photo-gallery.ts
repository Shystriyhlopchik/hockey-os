import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { GalleryPhoto } from './photo';

@Component({
  selector: 'app-photo-gallery',
  standalone: true,
  templateUrl: './photo-gallery.html',
  styleUrl: './photo-gallery.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoGallery {
  readonly photos = input.required<readonly GalleryPhoto[]>();
  readonly label = input('Фотогалерея');
  readonly notice = input('');
  private readonly selectedIndex = signal(0);
  private readonly failed = signal<readonly string[]>([]);
  protected readonly available = computed(() =>
    this.photos().filter((photo) => !this.failed().includes(photo.src)),
  );
  protected readonly index = computed(() =>
    Math.min(this.selectedIndex(), Math.max(0, this.available().length - 1)),
  );
  protected readonly selected = computed(() => this.available()[this.index()]);
  private pointer: { id: number; x: number; y: number } | null = null;

  protected select(index: number): void {
    this.selectedIndex.set(index);
  }

  protected move(direction: number): void {
    const count = this.available().length;
    if (count > 1) this.select((this.index() + direction + count) % count);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case 'ArrowLeft':
        this.move(-1);
        break;
      case 'ArrowRight':
        this.move(1);
        break;
      case 'Home':
        this.select(0);
        break;
      case 'End':
        this.select(Math.max(0, this.available().length - 1));
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected startSwipe(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0 || this.available().length < 2) return;
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected finishSwipe(event: PointerEvent): void {
    if (this.pointer?.id !== event.pointerId) return;
    const dx = event.clientX - this.pointer.x;
    const dy = event.clientY - this.pointer.y;
    this.pointer = null;
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
    if (event.type === 'pointerup' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      this.move(dx < 0 ? 1 : -1);
    }
  }

  protected imageFailed(src: string): void {
    this.failed.update((failed) => (failed.includes(src) ? failed : [...failed, src]));
  }
}
