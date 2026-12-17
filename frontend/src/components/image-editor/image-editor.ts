import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
const imageLabels = {
  player: ['Фотография игрока', 'фотографию игрока'],
  team: ['Логотип команды', 'логотип команды'],
  'team-photo': ['Фотография команды', 'фотографию команды'],
  gallery: ['Фотография', 'изображение'],
  cover: ['Обложка видео (необязательно)', 'обложку видео'],
} as const;
@Component({
  selector: 'app-image-editor',
  standalone: true,
  templateUrl: './image-editor.html',
  styleUrl: './image-editor.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageEditor {
  readonly imageUrl = input<string | null>(null);
  readonly kind = input<keyof typeof imageLabels>('player');
  protected readonly labels = computed(() => imageLabels[this.kind()]);
  readonly disabled = input(false);
  readonly fileSelected = output<File>();
  readonly removed = output<void>();
  protected choose(event: Event): void {
    const input = event.target as HTMLInputElement,
      file = input.files?.[0];
    if (file) this.fileSelected.emit(file);
    input.value = '';
  }
}
