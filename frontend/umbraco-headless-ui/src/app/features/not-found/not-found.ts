import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MessagePanelComponent } from '../../shared/components/message-panel/message-panel';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, MessagePanelComponent],
  template: `
    <div class="container section">
      <app-message-panel title="Page not found" message="The page you are looking for does not exist.">
        <a routerLink="/" class="btn btn--outline" style="margin-top: 1rem">Go to the home page</a>
      </app-message-panel>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {}
