import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { LocalDatePipe, TranslatePipe } from '../../../core/i18n/i18n.pipes';

/** Small panel that shows where a piece of content came from (for the demo). */
@Component({
  selector: 'app-content-source',
  imports: [TranslatePipe, LocalDatePipe],
  template: `
    <aside class="source" [attr.aria-label]="'source.label' | t">
      <span class="source__badge">Umbraco CMS</span>
      <span>{{ 'source.documentType' | t }} <code>{{ contentType() }}</code></span>
      <span>{{ 'source.culture' | t }} <code>{{ language.culture() }}</code></span>
      @if (updateDate()) {
        <span>{{ 'source.updated' | t }} {{ updateDate() | localDate: 'dateTime' }}</span>
      }
      @if (apiUrl()) {
        <a [href]="apiUrl()" target="_blank" rel="noopener">{{ 'source.viewJson' | t }}</a>
      }
    </aside>
  `,
  styles: `
    .source {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 1rem;
      padding: 0.75rem 1rem;
      border-radius: var(--radius-sm);
      background: var(--color-accent-soft);
      color: var(--color-ink-soft);
      font-size: 0.85rem;
    }
    .source__badge {
      padding: 0.15rem 0.6rem;
      border-radius: 999px;
      background: var(--color-accent);
      color: #fff;
      font-weight: 700;
      font-size: 0.75rem;
    }
    code {
      font-family: var(--font-mono);
      color: var(--color-accent);
    }
    a {
      color: var(--color-accent);
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContentSourceComponent {
  protected readonly language = inject(LanguageService);
  readonly contentType = input.required<string>();
  readonly updateDate = input<string>();
  readonly apiUrl = input<string>();
}
