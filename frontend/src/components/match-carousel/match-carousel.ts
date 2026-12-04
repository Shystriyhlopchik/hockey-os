import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { LeagueMatch, Team } from '../../core/models/league';
import { initialMatchIndex } from '../../features/calendar/match-calendar';
import { MatchCard } from '../match-card/match-card';

@Component({
  selector: 'app-match-carousel',
  standalone: true,
  imports: [MatchCard],
  templateUrl: './match-carousel.html',
  styleUrl: './match-carousel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchCarousel {
  readonly matches = input.required<readonly LeagueMatch[]>();
  readonly teams = input.required<readonly Team[]>();
  readonly tournaments = input.required<readonly { id: number; name: string }[]>();

  protected readonly names = computed(
    () => new Map(this.tournaments().map((tournament) => [tournament.id, tournament.name])),
  );
  protected readonly canPrevious = signal(false);
  protected readonly canNext = signal(false);
  protected readonly dragging = signal(false);
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly destroyRef = inject(DestroyRef);
  private initialized = false;
  private suppressClick = false;
  private pointer: { id: number; x: number; scroll: number } | null = null;

  constructor() {
    afterRenderEffect(() => {
      const matches = this.matches();
      const track = this.track().nativeElement;
      if (!matches.length) this.initialized = false;
      else if (!this.initialized) {
        track.scrollLeft = (
          track.children.item(initialMatchIndex(matches)) as HTMLElement
        ).offsetLeft;
        this.initialized = true;
      }
      this.updateBounds();
    });
    afterNextRender(() => {
      const track = this.track().nativeElement;
      const observer = new ResizeObserver(() => this.updateBounds());
      observer.observe(track);
      this.destroyRef.onDestroy(() => observer.disconnect());
      // Capture the click before RouterLink handles it: dragging must never open a match.
      fromEvent<MouseEvent>(track, 'click', { capture: true })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((event) => {
          if (this.suppressClick && event.detail > 0) {
            event.preventDefault();
            event.stopImmediatePropagation();
          }
          this.suppressClick = false;
        });
    });
  }

  protected updateBounds(): void {
    const track = this.track().nativeElement;
    this.canPrevious.set(track.scrollLeft > 2);
    this.canNext.set(track.scrollLeft < track.scrollWidth - track.clientWidth - 2);
  }

  protected move(direction: number): void {
    const track = this.track().nativeElement;
    const first = track.children.item(0) as HTMLElement | null;
    const second = track.children.item(1) as HTMLElement | null;
    const step = first && second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
    this.scrollTo(track.scrollLeft + direction * step);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const track = this.track().nativeElement;
    switch (event.key) {
      case 'ArrowLeft':
        this.move(-1);
        break;
      case 'ArrowRight':
        this.move(1);
        break;
      case 'Home':
        this.scrollTo(0);
        break;
      case 'End':
        this.scrollTo(track.scrollWidth);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected startDrag(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    this.suppressClick = false;
    this.pointer = {
      id: event.pointerId,
      x: event.clientX,
      scroll: this.track().nativeElement.scrollLeft,
    };
  }

  protected drag(event: PointerEvent): void {
    if (!this.pointer || this.pointer.id !== event.pointerId) return;
    const delta = event.clientX - this.pointer.x;
    if (!this.dragging() && Math.abs(delta) < 6) return;
    const track = this.track().nativeElement;
    if (!this.dragging()) {
      this.dragging.set(true);
      track.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    track.scrollLeft = this.pointer.scroll - delta;
  }

  protected endDrag(event: PointerEvent): void {
    if (this.pointer?.id !== event.pointerId) return;
    const track = this.track().nativeElement;
    this.suppressClick = this.dragging();
    this.pointer = null;
    this.dragging.set(false);
    if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    this.updateBounds();
  }

  protected leaveTrack(event: PointerEvent): void {
    if (!this.dragging()) this.endDrag(event);
  }

  private scrollTo(left: number): void {
    this.track().nativeElement.scrollTo({
      left,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
}
