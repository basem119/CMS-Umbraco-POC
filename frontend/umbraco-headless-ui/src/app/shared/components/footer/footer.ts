import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { LocalizePipe, TranslatePipe } from '../../../core/i18n/i18n.pipes';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, TranslatePipe, LocalizePipe],
  template: `
    <footer class="footer">
      <div class="container footer__inner">
        <div>
          <strong class="footer__brand">{{ 'brand.name' | t }}</strong>
          <p>{{ 'footer.about' | t }}</p>
        </div>
        <nav class="footer__links" [attr.aria-label]="'footer.nav' | t">
          <a [routerLink]="'/articles' | localize">{{ 'nav.articles' | t }}</a>
          <a [routerLink]="'/categories' | localize">{{ 'nav.categories' | t }}</a>
          <a [href]="backofficeUrl" target="_blank" rel="noopener">{{ 'footer.backoffice' | t }}</a>
        </nav>
      </div>
      <div class="container footer__api">
        <span>{{ 'footer.source' | t }}</span>
        <code dir="ltr">{{ apiBaseUrl }}</code>
      </div>
    </footer>
  `,
  styles: `
    .footer {
      margin-top: 4rem;
      background: var(--color-ink);
      color: #d1d5db;
      padding-block: 3rem 1.5rem;
    }
    .footer__inner {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 2rem;
    }
    .footer__brand {
      font-family: var(--font-serif);
      font-size: 1.3rem;
      color: #fff;
    }
    .footer p {
      max-width: 52ch;
      margin: 0.5rem 0 0;
      font-size: 0.95rem;
    }
    .footer__links {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    .footer__links a:hover {
      color: #fff;
      text-decoration: underline;
    }
    .footer__api {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      margin-top: 2.5rem;
      padding-top: 1.25rem;
      border-top: 1px solid #374151;
      font-size: 0.8rem;
      color: #9ca3af;
    }
    .footer__api code {
      font-family: var(--font-mono);
      color: #e5e7eb;
      word-break: break-all;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {
  protected readonly apiBaseUrl = environment.umbraco.apiBaseUrl;
  protected readonly backofficeUrl = environment.umbraco.backofficeUrl;
}
