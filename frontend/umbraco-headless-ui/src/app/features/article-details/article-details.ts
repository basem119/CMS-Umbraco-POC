import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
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

@Component({
  selector: 'app-article-details',
  imports: [
    DatePipe,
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
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** `:slug` route parameter (bound by the router). */
  readonly slug = input.required<string>();

  /** GET /content/item/articles/{slug}: route-based retrieval of a single Article. */
  protected readonly article = toSignal(
    combineLatest([toObservable(this.slug), this.reload$]).pipe(
      switchMap(([slug]) =>
        this.api.getArticle(slug).pipe(
          tap((article) => this.title.setTitle(`${article.title} · The Content Desk`)),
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
