import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { LanguageService } from './core/i18n/language.service';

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
    expect(links).toEqual(['Home', 'Articles', 'Categories', 'Open Umbraco ↗', 'العربية']);
    expect(el.querySelector('footer')?.textContent).toContain('/umbraco/delivery/api/v2');
  });

  it('switches the UI to Arabic, right to left', async () => {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(LanguageService).use('ar');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('nav#main-nav a')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['الرئيسية', 'المقالات', 'التصنيفات', 'فتح Umbraco ↗', 'English']);
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
  });
});
