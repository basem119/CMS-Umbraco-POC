import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { LanguageService } from '../../../core/i18n/language.service';
import { LocalizePipe, TranslatePipe } from '../../../core/i18n/i18n.pipes';
import { TranslationKey } from '../../../core/i18n/translations';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, LocalizePipe],
  templateUrl: './header.html',
  styleUrl: './header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);

  protected readonly menuOpen = signal(false);
  protected readonly backofficeUrl = environment.umbraco.backofficeUrl;

  protected readonly links: { path: string; label: TranslationKey; exact: boolean }[] = [
    { path: '/', label: 'nav.home', exact: true },
    { path: '/articles', label: 'nav.articles', exact: false },
    { path: '/categories', label: 'nav.categories', exact: false },
  ];

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** The current page in each other language (translated URL when the content has one). */
  protected readonly switchLinks = computed(() =>
    this.language.languages
      .filter((language) => language.code !== this.language.code())
      .map((language) => ({ language, url: this.language.switchUrl(language, this.url()) })),
  );

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
