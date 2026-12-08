import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Article } from '../../../core/models/article.model';

@Component({
  selector: 'app-article-card',
  imports: [RouterLink, DatePipe],
  templateUrl: './article-card.html',
  styleUrl: './article-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.featured]': "variant() === 'featured'" },
})
export class ArticleCardComponent {
  readonly article = input.required<Article>();
  readonly variant = input<'default' | 'featured'>('default');
}
