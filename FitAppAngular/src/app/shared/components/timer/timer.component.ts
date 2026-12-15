import { Component, computed, input } from '@angular/core';
import { outputFromObservable, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { IonProgressBar } from '@ionic/angular';
import {
  animationFrames,
  distinctUntilChanged,
  endWith,
  filter,
  map,
  of,
  shareReplay,
  switchMap,
  takeWhile,
} from 'rxjs';

interface CountdownState {
  remainingMs: number;
  completed: boolean;
  dur: number | null;
  key: number | null;
}

@Component({
  selector: 'app-timer',
  imports: [IonProgressBar],
  templateUrl: './timer.component.html',
  styleUrl: './timer.component.scss',
})
export class TimerComponent {
  duration = input<number | null>(null);
  resetKey = input<number | null>(null);

  private trigger$ = toObservable(
    computed(() => ({ dur: this.duration(), key: this.resetKey() }))
  ).pipe(
    distinctUntilChanged((prev, curr) => prev.dur === curr.dur && prev.key === curr.key)
  );

  private countdown$ = this.trigger$.pipe(
    switchMap(({ dur, key }) => {
      if (dur === null || dur <= 0) {
        return of<CountdownState>({
          remainingMs: 0,
          completed: false,
          dur,
          key,
        });
      }

      const totalMs = dur * 1000;
      const endTime = performance.now() + totalMs;

      return animationFrames().pipe(
        map(() => Math.min(totalMs, Math.max(0, endTime - performance.now()))),
        takeWhile((remainingMs) => remainingMs > 0),
        map<number, CountdownState>((remainingMs) => ({
          remainingMs,
          completed: false,
          dur,
          key,
        })),
        endWith<CountdownState>({
          remainingMs: 0,
          completed: true,
          dur,
          key,
        })
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  finished = outputFromObservable(
    this.countdown$.pipe(
      filter((state) => state.completed),
      map(() => void 0)
    )
  );

  private latestState = toSignal<CountdownState | null>(this.countdown$, {
    initialValue: null,
  });

  public timerIsVisible = computed(() => {
    const dur = this.duration();
    return dur !== null && dur > 0;
  });

  private remainingTimeMs = computed(() => {
    const dur = this.duration();
    const key = this.resetKey();
    if (dur === null || dur <= 0) return 0;

    const state = this.latestState();
    // Ignore stale emissions from a previous timer so a new run starts at full duration (progress = 0)
    if (!state || state.dur !== dur || state.key !== key) {
      return dur * 1000;
    }

    return state.remainingMs;
  });

  public progress = computed(() => {
    const dur = this.duration();
    if (dur === null || dur <= 0) return 0;
    const durationMs = dur * 1000;
    const elapsedRatio = (durationMs - this.remainingTimeMs()) / durationMs;
    return Math.min(1, Math.max(0, elapsedRatio));
  });

  public timeLeft = computed(() => Math.round(this.remainingTimeMs() / 100) / 10);
  public formattedTime = computed(() => this.timeLeft().toFixed(1));
  public timeParts = computed(() => {
    const [intPart, floatPart] = this.formattedTime().split('.');
    return { intPart, floatPart };
  });
}