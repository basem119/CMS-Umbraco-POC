import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, combineLatest, switchMap } from 'rxjs';
import { UmbracoApiService } from '../../core/services/umbraco-api.service';
import { LoadState, withLoadState } from '../../core/utils/load-state';
import { ArticleCardComponent } from '../../shared/components/article-card/article-card';
import { LoadingComponent } from '../../shared/components/loading/loading';
import { MessagePanelComponent } from '../../shared/components/message-panel/message-panel';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/i18n.pipes';

/** Page size for the Delivery API `take` parameter. */
export const ARTICLES_PAGE_SIZE = 3;

@Component({
  selector: 'app-articles',
  imports: [RouterLink, ArticleCardComponent, LoadingComponent, MessagePanelComponent, TranslatePipe, LocalizePipe],
  templateUrl: './articles.html',
  styleUrl: './articles.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticlesComponent {
  private readonly api = inject(UmbracoApiService);
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** `?page=` query parameter (bound by the router). */
  readonly page = input<string>();

  protected readonly pageSize = ARTICLES_PAGE_SIZE;
  protected readonly currentPage = computed(() => Math.max(1, Number.parseInt(this.page() ?? '1', 10) || 1));

  /** GET /content?filter=contentType:article&sort=publishedDate:desc&skip=..&take=.. */
  protected readonly articles = toSignal(
    combineLatest([toObservable(this.currentPage), this.reload$]).pipe(
      switchMap(([page]) =>
        this.api.getArticles({ skip: (page - 1) * ARTICLES_PAGE_SIZE, take: ARTICLES_PAGE_SIZE }).pipe(withLoadState()),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<never> },
  );

  protected readonly categories = toSignal(this.api.getCategories().pipe(withLoadState()), {
    initialValue: { status: 'loading' } as LoadState<never>,
  });

  protected readonly totalPages = computed(() => {
    const state = this.articles();
    return state.status === 'success' ? Math.max(1, Math.ceil(state.data.total / ARTICLES_PAGE_SIZE)) : 1;
  });

  protected readonly pages = computed(() => Array.from({ length: this.totalPages() }, (_, i) => i + 1));

  protected retry(): void {
    this.reload$.next();
  }
}
