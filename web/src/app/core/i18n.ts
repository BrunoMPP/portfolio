import { DOCUMENT, Location } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { PROFILES } from '../profile/profile';

export type Lang = 'en' | 'pt';

const EN = {
  'nav.projects': 'Projects',
  'nav.blog': 'Blog',
  'nav.architecture': 'Architecture',
  'nav.contact': 'Contact',
  'nav.skip': 'Skip to content',
  'nav.switchLang': 'Leia em português',
  'nav.themeDark': 'Switch to the night sky (dark theme)',
  'nav.themeLight': 'Switch to paper (light theme)',
  'footer.made': 'Drawn and coded by hand in São Paulo.',

  'home.hello': 'hi, I’m',
  'home.thatsMe': '(that’s me)',
  'home.ctaWork': 'See my work',
  'home.ctaBlog': 'Read the blog',
  'home.resume': 'Résumé (PDF)',
  'home.domainsKicker': 'what I know best',
  'home.domainsHeading': 'Two domains, end to end',
  'home.flowHappy': 'the happy path',
  'home.concernsProof':
    'The same rules run this site’s cross-posting engine: a transactional outbox, exponential backoff, no blind retries on POST.',
  'home.concernsProofLink': 'See the architecture →',
  'home.numbersKicker': 'scale of the platforms I’ve worked on',
  'home.numbersNote': 'Public company figures (TOTVS earnings releases, wake.tech): the work of whole teams, where I was one of the engineers.',
  'home.aboutKicker': 'about me',
  'home.aboutHeading': 'Pragmatic engineering for production systems',
  'home.notes': 'field notes',
  'home.experience': 'Experience',
  'home.teams': 'Worked daily with teams in',
  'home.basedIn': 'Based in',
  'home.languages': 'Languages',
  'home.education': 'Education',
  'home.lookingFor': 'Looking for',
  'home.toolboxKicker': 'toolbox',
  'home.toolboxHeading': 'What I work with',
  'home.journeyKicker': 'journey',
  'home.journeyHeading': 'A career, drawn as a constellation',
  'home.next': 'next: a remote team?',
  'home.journeyAria': 'Career timeline: IBM in 2017, Dell in 2019, Wake in 2020 and TOTVS Techfin in 2025.',
  'home.projectsKicker': 'projects',
  'home.projectsHeading': 'Things I’ve built',
  'home.allProjects': 'All projects →',
  'home.projectsEmpty': 'Case studies coming soon. Meanwhile, see how this site is built.',
  'home.nowKicker': 'now',
  'home.nowHeading': 'What I’m up to',
  'home.nowUpdated': 'Updated',
  'home.writingKicker': 'writing',
  'home.writingHeading': 'Latest articles',
  'home.allArticles': 'All articles →',
  'home.writingEmpty': 'First articles coming soon.',
  'home.contactKicker': 'say hi',
  'home.contactHeading': 'Let’s build something reliable together.',
  'home.contactBody': 'I’m open to senior engineering roles with remote, distributed teams. The fastest way to reach me is LinkedIn.',
  'home.contactLinkedIn': 'Message me on LinkedIn',
  'home.email': 'Email',

  'common.minRead': 'min read',
  'common.share': 'Share',
  'common.copyLink': 'Copy link',
  'common.copied': 'Link copied',

  'blog.kicker': 'blog',
  'blog.title': 'Notes on .NET, Angular and building reliable systems',
  'blog.intro': 'Also cross-posted to dev.to and Medium. Subscribe via',
  'blog.all': 'All',
  'blog.empty': 'No articles yet',
  'blog.description': 'Articles about C#, .NET, Angular, SQL and software architecture.',
  'article.back': '← All articles',
  'article.connect': 'Connect on LinkedIn →',

  'projects.kicker': 'projects',
  'projects.title': 'Case studies',
  'projects.intro': 'What I built, why it was built that way, and what I learned. Each one has the architecture, the trade-offs and the source code.',
  'projects.all': 'All',
  'projects.empty': 'The first case studies are on the way.',
  'projects.readCase': 'Read the case study →',
  'projects.description': 'Case studies of systems built with .NET, Angular, SQL and cloud: architecture, trade-offs and source code.',
  'project.back': '← All projects',
  'project.kicker': 'case study',
  'project.role': 'Role',
  'project.stack': 'Stack',
  'project.published': 'Published',
  'project.source': 'Source code',
  'project.demo': 'Live demo',

  'notFound.title': 'This page drifted out of orbit.',
  'notFound.body': 'It may have been moved or unpublished.',
  'notFound.home': 'Go home',
  'notFound.blog': 'Read the blog'
} as const;

export type DictKey = keyof typeof EN;

const PT: Record<DictKey, string> = {
  'nav.projects': 'Projetos',
  'nav.blog': 'Blog',
  'nav.architecture': 'Arquitetura',
  'nav.contact': 'Contato',
  'nav.skip': 'Pular para o conteúdo',
  'nav.switchLang': 'Read in English',
  'nav.themeDark': 'Mudar para o céu noturno (tema escuro)',
  'nav.themeLight': 'Mudar para o papel (tema claro)',
  'footer.made': 'Desenhado e programado à mão em São Paulo.',

  'home.hello': 'oi, eu sou o',
  'home.thatsMe': '(sou eu)',
  'home.ctaWork': 'Ver meus projetos',
  'home.ctaBlog': 'Ler o blog',
  'home.resume': 'Currículo (PDF)',
  'home.domainsKicker': 'o que eu mais conheço',
  'home.domainsHeading': 'Dois domínios, de ponta a ponta',
  'home.flowHappy': 'o caminho feliz',
  'home.concernsProof':
    'As mesmas regras rodam no motor de publicação cruzada deste site: outbox transacional, backoff exponencial, nada de retry cego em POST.',
  'home.concernsProofLink': 'Ver a arquitetura →',
  'home.numbersKicker': 'escala das plataformas em que trabalhei',
  'home.numbersNote': 'Números públicos das empresas (resultados da TOTVS, wake.tech): trabalho de times inteiros, dos quais fui um dos engenheiros.',
  'home.aboutKicker': 'sobre mim',
  'home.aboutHeading': 'Engenharia pragmática para sistemas em produção',
  'home.notes': 'anotações',
  'home.experience': 'Experiência',
  'home.teams': 'Trabalhei todo dia com times de',
  'home.basedIn': 'Moro em',
  'home.languages': 'Idiomas',
  'home.education': 'Formação',
  'home.lookingFor': 'Procurando',
  'home.toolboxKicker': 'ferramentas',
  'home.toolboxHeading': 'Com o que eu trabalho',
  'home.journeyKicker': 'trajetória',
  'home.journeyHeading': 'Uma carreira desenhada como constelação',
  'home.next': 'próximo: um time remoto?',
  'home.journeyAria': 'Linha do tempo: IBM em 2017, Dell em 2019, Wake em 2020 e TOTVS Techfin em 2025.',
  'home.projectsKicker': 'projetos',
  'home.projectsHeading': 'O que eu construí',
  'home.allProjects': 'Todos os projetos →',
  'home.projectsEmpty': 'Estudos de caso chegando. Enquanto isso, veja como este site foi construído.',
  'home.nowKicker': 'agora',
  'home.nowHeading': 'No que estou trabalhando',
  'home.nowUpdated': 'Atualizado em',
  'home.writingKicker': 'escrita',
  'home.writingHeading': 'Artigos recentes',
  'home.allArticles': 'Todos os artigos →',
  'home.writingEmpty': 'Os primeiros artigos estão chegando.',
  'home.contactKicker': 'diga oi',
  'home.contactHeading': 'Vamos construir algo confiável juntos.',
  'home.contactBody': 'Estou aberto a vagas sêniores com times remotos e distribuídos. O jeito mais rápido de falar comigo é pelo LinkedIn.',
  'home.contactLinkedIn': 'Fale comigo no LinkedIn',
  'home.email': 'E-mail',

  'common.minRead': 'min de leitura',
  'common.share': 'Compartilhar',
  'common.copyLink': 'Copiar link',
  'common.copied': 'Link copiado',

  'blog.kicker': 'blog',
  'blog.title': 'Notas sobre .NET, Angular e sistemas confiáveis',
  'blog.intro': 'Também publicados no dev.to e no Medium. Assine via',
  'blog.all': 'Todos',
  'blog.empty': 'Nenhum artigo ainda',
  'blog.description': 'Artigos sobre C#, .NET, Angular, SQL e arquitetura de software.',
  'article.back': '← Todos os artigos',
  'article.connect': 'Conectar no LinkedIn →',

  'projects.kicker': 'projetos',
  'projects.title': 'Estudos de caso',
  'projects.intro': 'O que eu construí, por que foi construído assim e o que aprendi. Cada um tem a arquitetura, as escolhas e o código-fonte.',
  'projects.all': 'Todos',
  'projects.empty': 'Os primeiros estudos de caso estão a caminho.',
  'projects.readCase': 'Ler o estudo de caso →',
  'projects.description': 'Estudos de caso de sistemas construídos com .NET, Angular, SQL e cloud: arquitetura, escolhas e código-fonte.',
  'project.back': '← Todos os projetos',
  'project.kicker': 'estudo de caso',
  'project.role': 'Papel',
  'project.stack': 'Stack',
  'project.published': 'Publicado',
  'project.source': 'Código-fonte',
  'project.demo': 'Demo',

  'notFound.title': 'Esta página saiu de órbita.',
  'notFound.body': 'Ela pode ter sido movida ou despublicada.',
  'notFound.home': 'Ir para o início',
  'notFound.blog': 'Ler o blog'
};

const DICTIONARIES: Record<Lang, Record<DictKey, string>> = { en: EN, pt: PT };

export function langFromPath(path: string): Lang {
  return /^\/pt(\/|$|\?|#)/.test(path) ? 'pt' : 'en';
}

/**
 * Language comes from the URL (/pt/... is Portuguese), so every page is prerendered in both
 * languages with the right <html lang> — no flash, and search engines see both versions.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);

  readonly lang = signal<Lang>(langFromPath(inject(Location).path()));
  readonly profile = computed(() => PROFILES[this.lang()]);
  /** Locale id for Angular pipes (pt is registered in app.config). */
  readonly locale = computed(() => (this.lang() === 'pt' ? 'pt' : 'en-US'));

  constructor() {
    this.applyLang(this.lang());
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.applyLang(langFromPath(e.urlAfterRedirects)));
  }

  t(key: DictKey): string {
    return DICTIONARIES[this.lang()][key];
  }

  /** "/projects" → "/pt/projects" when browsing in Portuguese. */
  link(path: string): string {
    if (this.lang() === 'en') return path;
    return path === '/' ? '/pt' : `/pt${path}`;
  }

  /** The same page in the other language. */
  alternateUrl(currentUrl: string): string {
    const [path] = currentUrl.split(/[?#]/);
    if (this.lang() === 'pt') {
      const stripped = path.replace(/^\/pt/, '');
      return stripped === '' ? '/' : stripped;
    }
    return path === '/' ? '/pt' : `/pt${path}`;
  }

  private applyLang(lang: Lang): void {
    this.lang.set(lang);
    this.document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  }
}
