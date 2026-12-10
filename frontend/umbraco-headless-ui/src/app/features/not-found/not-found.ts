import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MessagePanelComponent } from '../../shared/components/message-panel/message-panel';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/i18n.pipes';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, MessagePanelComponent, TranslatePipe, LocalizePipe],
  template: `
    <div class="container section">
      <app-message-panel [title]="'notFound.title' | t" [message]="'notFound.message' | t">
        <a [routerLink]="'/' | localize" class="btn btn--outline" style="margin-top: 1rem">{{ 'notFound.home' | t }}</a>
      </app-message-panel>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {}
