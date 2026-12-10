import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../../core/i18n/i18n.pipes';

/** Error and empty states. */
@Component({
  selector: 'app-message-panel',
  imports: [TranslatePipe],
  template: `
    <div class="panel" [class.panel--error]="kind() === 'error'" [attr.role]="kind() === 'error' ? 'alert' : null">
      <span class="panel__icon" aria-hidden="true">{{ kind() === 'error' ? '!' : '∅' }}</span>
      <div>
        <h3>{{ title() }}</h3>
        @if (message()) {
          <p>{{ message() }}</p>
        }
        @if (retryable()) {
          <button type="button" class="btn btn--outline" (click)="retry.emit()">{{ 'common.tryAgain' | t }}</button>
        }
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .panel {
      display: flex;
      gap: 1rem;
      align-items: flex-start;
      padding: 1.5rem;
      border: 1px dashed var(--color-border);
      border-radius: var(--radius);
      background: var(--color-surface);
      color: var(--color-ink-soft);
    }
    .panel--error {
      border: 1px solid #fecdca;
      background: var(--color-danger-soft);
    }
    .panel__icon {
      display: grid;
      place-items: center;
      flex: none;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--color-accent-soft);
      color: var(--color-accent);
      font-weight: 700;
    }
    .panel--error .panel__icon {
      background: #fee4e2;
      color: var(--color-danger);
    }
    h3 {
      font-family: var(--font-sans);
      font-size: 1.05rem;
    }
    p {
      margin: 0.35rem 0 0;
    }
    .btn {
      margin-top: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessagePanelComponent {
  readonly kind = input<'error' | 'empty'>('empty');
  readonly title = input.required<string>();
  readonly message = input<string>();
  readonly retryable = input(false);
  readonly retry = output<void>();
}
