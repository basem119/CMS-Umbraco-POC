import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Article } from '../../../core/models/article.model';
import { I18N_PIPES } from '../../../core/i18n/i18n.pipes';

@Component({
  selector: 'app-article-card',
  imports: [RouterLink, ...I18N_PIPES],
  templateUrl: './article-card.html',
  styleUrl: './article-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.featured]': "variant() === 'featured'" },
})
export class ArticleCardComponent {
  readonly article = input.required<Article>();
  readonly variant = input<'default' | 'featured'>('default');
}
