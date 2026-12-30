import { Injectable } from '@angular/core';
import { catchError, defer, EMPTY, exhaustMap, from, interval, merge, Observable, of, Subscription } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PollingService {
  watch(task: () => Observable<unknown> | Promise<unknown>, intervalMs = 1000 / 3): Subscription {
    return merge(of(0), interval(intervalMs)).pipe(
      exhaustMap(() => defer(() => from(task())).pipe(
        catchError((error) => {
          console.error('Background refresh failed:', error);
          return EMPTY;
        })
      ))
    ).subscribe();
  }
}
