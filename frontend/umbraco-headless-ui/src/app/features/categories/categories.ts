import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, of, switchMap } from 'rxjs';
import { UmbracoApiService } from '../../core/services/umbraco-api.service';
import { LoadState, withLoadState } from '../../core/utils/load-state';
import { Article } from '../../core/models/article.model';
import { Category } from '../../core/models/category.model';
import { Paged } from '../../core/services/umbraco-api.service';
import { ArticleCardComponent } from '../../shared/components/article-card/article-card';
import { LoadingComponent } from '../../shared/components/loading/loading';
import { MessagePanelComponent } from '../../shared/components/message-panel/message-panel';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/i18n.pipes';
import { LanguageService } from '../../core/i18n/language.service';
import { pageTitle } from '../../core/i18n/language.routing';

@Component({
  selector: 'app-categories',
  imports: [RouterLink, ArticleCardComponent, LoadingComponent, MessagePanelComponent, TranslatePipe, LocalizePipe],
  templateUrl: './categories.html',
  styleUrl: './categories.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoriesComponent {
  private readonly api = inject(UmbracoApiService);
  private readonly title = inject(Title);
  private readonly language = inject(LanguageService);
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** Optional `:slug` route parameter: the selected category. */
  readonly slug = input<string>();

  /** GET /content?filter=contentType:category&sort=name:asc */
  protected readonly categories = toSignal(
    this.reload$.pipe(switchMap(() => this.api.getCategories().pipe(withLoadState()))),
    { initialValue: { status: 'loading' } as LoadState<never> },
  );

  protected readonly selected = computed<Category | null | undefined>(() => {
    const state = this.categories();
    const slug = this.slug();
    if (!slug || state.status !== 'success') {
      return null;
    }
    // undefined = a slug was requested but no such published category exists.
    return state.data.find((c) => c.slug === slug);
  });

  /** GET /content?filter=contentType:article&filter=category:{id}&sort=publishedDate:desc */
  protected readonly articles = toSignal(
    toObservable(this.selected).pipe(
      switchMap((category) =>
        category ? this.api.getArticles({ categoryId: category.id, take: 50 }).pipe(withLoadState()) : of(null),
      ),
    ),
    { initialValue: null as LoadState<Paged<Article>> | null },
  );

  constructor() {
    effect(() => {
      const category = this.selected();
      this.title.setTitle(pageTitle(this.language, category ? category.name : this.language.t('nav.categories')));
      this.language.setAlternates(category?.alternatePaths);
    });
    inject(DestroyRef).onDestroy(() => this.language.setAlternates(null));
  }

  protected retry(): void {
    this.reload$.next();
  }
}
