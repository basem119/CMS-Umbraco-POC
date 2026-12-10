import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, switchMap } from 'rxjs';
import { UmbracoApiService } from '../../core/services/umbraco-api.service';
import { LoadState, withLoadState } from '../../core/utils/load-state';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/i18n.pipes';
import { ArticleCardComponent } from '../../shared/components/article-card/article-card';
import { LoadingComponent } from '../../shared/components/loading/loading';
import { MessagePanelComponent } from '../../shared/components/message-panel/message-panel';
import { ContentSourceComponent } from '../../shared/components/content-source/content-source';

const LOADING = { status: 'loading' } as const;

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    ArticleCardComponent,
    LoadingComponent,
    MessagePanelComponent,
    ContentSourceComponent,
    TranslatePipe,
    LocalizePipe,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly api = inject(UmbracoApiService);
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** Home Page node of the current language: hero + featured articles (expanded). */
  protected readonly home = toSignal(
    this.reload$.pipe(switchMap(() => this.api.getHomePage().pipe(withLoadState()))),
    { initialValue: LOADING as LoadState<never> },
  );

  /** Three newest articles (filter=contentType:article, sort=publishedDate:desc, take=3). */
  protected readonly latest = toSignal(
    this.reload$.pipe(switchMap(() => this.api.getArticles({ take: 3 }).pipe(withLoadState()))),
    { initialValue: LOADING as LoadState<never> },
  );

  protected readonly categories = toSignal(
    this.reload$.pipe(switchMap(() => this.api.getCategories().pipe(withLoadState()))),
    { initialValue: LOADING as LoadState<never> },
  );

  // The page is recreated when the language changes (LanguageRouteReuseStrategy), so this stays current.
  protected readonly homeApiUrl = this.api.apiUrlForRoute(this.api.homeRoute());

  protected retry(): void {
    this.reload$.next();
  }
}
