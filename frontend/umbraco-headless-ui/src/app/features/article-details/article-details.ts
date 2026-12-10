import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { UmbracoApiService } from '../../core/services/umbraco-api.service';
import { LoadState, withLoadState } from '../../core/utils/load-state';
import { Article } from '../../core/models/article.model';
import { ArticleCardComponent } from '../../shared/components/article-card/article-card';
import { LoadingComponent } from '../../shared/components/loading/loading';
import { MessagePanelComponent } from '../../shared/components/message-panel/message-panel';
import { ContentSourceComponent } from '../../shared/components/content-source/content-source';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';
import { LanguageService } from '../../core/i18n/language.service';
import { pageTitle } from '../../core/i18n/language.routing';

@Component({
  selector: 'app-article-details',
  imports: [
    ...I18N_PIPES,
    RouterLink,
    ArticleCardComponent,
    LoadingComponent,
    MessagePanelComponent,
    ContentSourceComponent,
  ],
  templateUrl: './article-details.html',
  styleUrl: './article-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleDetailsComponent {
  private readonly api = inject(UmbracoApiService);
  private readonly title = inject(Title);
  private readonly language = inject(LanguageService);
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** `:slug` route parameter (bound by the router). */
  readonly slug = input.required<string>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.language.setAlternates(null));
  }

  /** GET /content/item/{lang}/articles/{slug}: route-based retrieval of a single Article. */
  protected readonly article = toSignal(
    combineLatest([toObservable(this.slug), this.reload$]).pipe(
      switchMap(([slug]) =>
        this.api.getArticle(slug).pipe(
          tap((article) => {
            this.title.setTitle(pageTitle(this.language, article.title));
            // Lets the language switcher open this article's translated URL.
            this.language.setAlternates(article.alternatePaths);
          }),
          withLoadState(),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<never> },
  );

  /** Other articles in the same category (custom `category:` filter on the Delivery API). */
  protected readonly related = toSignal(
    toObservable(
      computed(() => {
        const state = this.article();
        return state.status === 'success' ? state.data : null;
      }),
    ).pipe(
      switchMap((article: Article | null) =>
        article?.category
          ? this.api.getArticles({ categoryId: article.category.id, take: 4 }).pipe(
              map((page) => page.items.filter((item) => item.id !== article.id).slice(0, 3)),
            )
          : of([]),
      ),
    ),
    { initialValue: [] as Article[] },
  );

  protected apiUrl(article: Article): string {
    return this.api.apiUrlForRoute(article.routePath);
  }

  protected retry(): void {
    this.reload$.next();
  }
}
