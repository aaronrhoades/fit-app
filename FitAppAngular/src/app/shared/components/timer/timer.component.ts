import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal, outputFromObservable } from '@angular/core/rxjs-interop';
import { IonProgressBar } from "@ionic/angular/standalone";
import { interval, of, concat } from 'rxjs';
import { switchMap, map, takeWhile, startWith, filter, share } from 'rxjs/operators';

@Component({
  selector: 'app-timer',
  imports: [IonProgressBar],
  templateUrl: './timer.component.html',
  styleUrl: './timer.component.scss',
})
export class TimerComponent {
  duration = input<number | null>(null);
  resetKey = input<number | null>(null);

  // Combine inputs into a single reactive trigger stream
  private trigger$ = toObservable(
    computed(() => ({ dur: this.duration(), key: this.resetKey() }))
  );

  // Core countdown stream shared across UI state and the finished output
  private remainingTimeMs$ = this.trigger$.pipe(
    switchMap(({ dur }) => {
      if (dur === null || dur <= 0) {
        return of(0);
      }

      const totalMs = dur * 1000;
      return interval(100).pipe(
        map(tick => totalMs - (tick + 1) * 100),
        takeWhile(ms => ms >= 0),
        startWith(totalMs)
      );
    }),
    share() // Share the countdown stream between the UI signal and finished output
  );

  // Automatically emits to the parent when the timer hits 0 on a valid duration
  finished = outputFromObservable(
    this.remainingTimeMs$.pipe(
      filter(ms => ms === 0 && this.duration() !== null && this.duration()! > 0),
      map(() => void 0)
    )
  );

  // Controls timer visibility with a brief false-to-true transition
  timerIsVisible = toSignal(
    this.trigger$.pipe(
      switchMap(({ dur }) => {
        if (dur === null) return of(false);
        // Emits false immediately, then true on the next microtask
        return concat(of(false), Promise.resolve(true));
      })
    ),
    { initialValue: false }
  );

  private remainingTimeMs = toSignal(this.remainingTimeMs$, { initialValue: 0 });

  public progress = computed(() => {
    const dur = this.duration();
    if (dur === null || dur <= 0) return 0;
    const durationMs = dur * 1000;
    return (durationMs - this.remainingTimeMs()) / durationMs;
  });

  public timeLeft = computed(() => Math.round(this.remainingTimeMs() / 100) / 10);
  public formattedTime = computed(() => this.timeLeft().toFixed(1));
  public timeParts = computed(() => {
    const [intPart, floatPart] = this.formattedTime().split('.');
    return { intPart, floatPart };
  });

}
