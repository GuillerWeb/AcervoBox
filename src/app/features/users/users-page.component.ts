import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-users-page',
  template: `
    <section class="page simple">
      <h1>Amigos</h1>
      <p>A lista de amigos ainda está em construção.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPageComponent {}
