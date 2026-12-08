import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the header navigation and footer', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('nav#main-nav a')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Home', 'Articles', 'Categories', 'Open Umbraco ↗']);
    expect(el.querySelector('footer')?.textContent).toContain('/umbraco/delivery/api/v2');
  });
});
