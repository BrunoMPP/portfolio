import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n, Lang } from '../../core/i18n';
import { Seo } from '../../core/seo';

interface Decision {
  title: string;
  context: string;
  decision: string;
  tradeOff: string;
}

const CONTENT = {
  en: {
    kicker: 'architecture',
    title: 'How this site is built',
    lead:
      'This portfolio is a small production system, built and documented the way I build systems at work: boring where it can be, ' +
      'careful where it has to be. Here is how the pieces fit, the decisions behind them and what they cost.',
    source: 'Browse the source code',
    seoDescription: 'How this portfolio is built: prerendered Angular, a .NET 10 API, a transactional outbox for cross-posting and a $0/month deployment.',
    bigPictureTitle: 'The big picture',
    bigPictureText:
      'Visitors only ever touch static files on a CDN. The API exists for me: it powers the admin area, stores content and runs ' +
      'the publishing queue that cross-posts articles and rebuilds the site.',
    publishingTitle: 'Publishing without losing anything',
    publishingText:
      'When I click Publish, the API saves the article and its publishing jobs in one transaction (the transactional outbox pattern). ' +
      'If dev.to is down, the article is still saved and the job waits for its turn.',
    decisionsTitle: 'Decisions and trade-offs',
    labels: { context: 'Context', decision: 'Decision', tradeOff: 'Trade-off' },
    decisions: [
      {
        title: 'Prerendered static pages for visitors',
        context: 'Recruiters open the site once, on any device, and leave in seconds if it is slow. The API runs on a free tier that sleeps.',
        decision: 'Every public page — including one per article and per project, in English and Portuguese — is prerendered by Angular at build time and served from a CDN.',
        tradeOff: 'New content goes live after a rebuild (about two minutes) instead of instantly.'
      },
      {
        title: 'Transactional outbox for cross-posting',
        context: 'Publishing calls dev.to, Medium, LinkedIn and a deploy hook. Any of them can be down or slow.',
        decision: 'The article and its publishing jobs are written in the same database transaction. A background worker executes the jobs with exponential backoff.',
        tradeOff: 'Cross-posting is eventually consistent: the admin shows "pending" for a few seconds.'
      },
      {
        title: 'Transient and permanent failures are different',
        context: 'Retrying a 401 (bad API key) forever is noise; giving up on a 503 is data loss.',
        decision: '5xx, 429 and timeouts are retried from 30 s up to 30 min; 401/403/422 fail fast and wait for a manual retry.',
        tradeOff: 'Each integration has to classify its errors.'
      },
      {
        title: 'No HTTP-level retries on POST',
        context: 'A timeout after the remote side accepted a POST would create a duplicate post if retried blindly.',
        decision: 'Polly retries are disabled for unsafe methods; the outbox owns retries and stores the external id after the first success.',
        tradeOff: 'Slightly slower recovery from a single network blip.'
      },
      {
        title: 'Canonical URLs everywhere',
        context: 'The same article lives on this site, dev.to, Medium and LinkedIn.',
        decision: 'Every copy points back here with a canonical link, so search engines credit the original.',
        tradeOff: 'Medium only supports it through its import tool.'
      },
      {
        title: 'One small deployable, not microservices',
        context: 'One author, a handful of requests per day.',
        decision: 'A single ASP.NET Core service with clear internal boundaries (articles, projects, syndication, jobs).',
        tradeOff: 'Scaling the worker out would need SELECT … FOR UPDATE SKIP LOCKED or a real queue.'
      }
    ] satisfies Decision[],
    qualityTitle: 'Quality and security',
    quality: [
      { strong: 'Integration tests', text: 'run the real HTTP pipeline and database with fake dev.to/Medium clients and a controllable clock, so retries and backoff are tested without waiting.' },
      { strong: 'CI on every push', text: 'build, tests, a check that EF Core migrations match the model, and a Docker image build.' },
      { strong: 'Admin access', text: 'one account, PBKDF2-hashed password, short-lived JWT, login rate limiting (5 attempts per minute).' },
      { strong: 'Encrypted secrets at rest', text: 'the LinkedIn token is encrypted with ASP.NET Data Protection; API keys live in the host environment, never in the repository.' },
      { strong: 'Static public pages', text: 'no server to attack on the public side, and every page works without JavaScript.' }
    ],
    stackTitle: 'The same tools I use at work',
    stackHeaders: ['Concern', 'In this project', 'In production at work'],
    stack: [
      ['Backend', 'ASP.NET Core minimal APIs on .NET 10', '.NET 8 services at TOTVS Techfin and Wake'],
      ['Reliability', 'Transactional outbox, backoff, idempotent updates', 'Payment flows with RabbitMQ; Kafka at Wake'],
      ['Data', 'EF Core migrations, indexed queries', 'SQL Server tuning at Wake and Dell'],
      ['Frontend', 'Angular with signals and static prerendering', 'Angular apps at Techfin and Wake'],
      ['Delivery', 'GitHub Actions, Docker, migration checks', 'GitLab CI/CD, Docker and Kubernetes']
    ],
    costTitle: 'What it costs',
    costHeaders: ['Piece', 'Service', 'Per month'],
    cost: [
      ['Public site', 'Cloudflare Pages', '$0'],
      ['API (Docker)', 'Render free web service', '$0'],
      ['Database', 'Neon (PostgreSQL)', '$0'],
      ['CI', 'GitHub Actions', '$0'],
      ['Domain', 'Registrar at cost', '≈ $1']
    ],
    blogNote: 'Want the long versions?',
    blogLink: 'Read the blog',
    d: {
      public: 'Public', private: 'Private', visitors: 'Visitors', visitorsSub: 'recruiters, readers', cdnSub: 'static HTML + JSON',
      build: 'Static build', buildSub: 'Angular prerender', admin: 'Admin', adminSub: 'Angular SPA', api: 'ASP.NET Core API',
      apiSub: '.NET 10 · Docker', db: 'PostgreSQL', dbSub: 'content + outbox', worker: 'Outbox worker', workerSub: 'retries + backoff',
      cross: 'Cross-posting', crossSub: 'dev.to · Medium · LinkedIn', hook: 'Deploy hook', hookSub: 'starts a rebuild',
      deploy: 'deploy', jobs: 'jobs', youAreHere: 'you are here',
      saved: 'Article saved', savedSub: '+ jobs, one transaction', pending: 'Pending', pendingSub: 'waiting for its turn',
      completed: 'Completed', completedSub: 'external id stored', failed: 'Failed', failedSub: '401, 422 or 6 attempts',
      success: 'success', permanent: 'permanent error', transient: 'transient error: retry in 30 s, 1 min, 2 min … 30 min',
      retryNow: '"Retry now" in the admin'
    }
  },
  pt: {
    kicker: 'arquitetura',
    title: 'Como este site foi construído',
    lead:
      'Este portfólio é um pequeno sistema de produção, construído e documentado do jeito que construo sistemas no trabalho: ' +
      'simples onde pode ser, cuidadoso onde precisa ser. Aqui estão as peças, as decisões por trás delas e quanto custam.',
    source: 'Ver o código-fonte',
    seoDescription: 'Como este portfólio foi construído: Angular pré-renderizado, API em .NET 10, outbox transacional para publicação cruzada e custo zero por mês.',
    bigPictureTitle: 'A visão geral',
    bigPictureText:
      'Quem visita só acessa arquivos estáticos numa CDN. A API existe para mim: ela alimenta a área administrativa, guarda o conteúdo ' +
      'e roda a fila de publicação que replica os artigos e reconstrói o site.',
    publishingTitle: 'Publicar sem perder nada',
    publishingText:
      'Quando clico em Publicar, a API salva o artigo e os jobs de publicação na mesma transação (o padrão outbox transacional). ' +
      'Se o dev.to estiver fora do ar, o artigo continua salvo e o job espera a vez dele.',
    decisionsTitle: 'Decisões e trade-offs',
    labels: { context: 'Contexto', decision: 'Decisão', tradeOff: 'Custo' },
    decisions: [
      {
        title: 'Páginas estáticas pré-renderizadas para visitantes',
        context: 'Recrutadores abrem o site uma vez, em qualquer aparelho, e saem em segundos se estiver lento. A API roda num plano gratuito que dorme.',
        decision: 'Toda página pública — inclusive uma por artigo e por projeto, em inglês e português — é pré-renderizada pelo Angular no build e servida por uma CDN.',
        tradeOff: 'Conteúdo novo entra no ar depois de um rebuild (uns dois minutos), não na hora.'
      },
      {
        title: 'Outbox transacional para publicação cruzada',
        context: 'Publicar chama dev.to, Medium, LinkedIn e um deploy hook. Qualquer um pode estar fora do ar ou lento.',
        decision: 'O artigo e os jobs de publicação são gravados na mesma transação. Um worker em segundo plano executa os jobs com backoff exponencial.',
        tradeOff: 'A publicação cruzada é eventualmente consistente: o admin mostra "pendente" por alguns segundos.'
      },
      {
        title: 'Falhas transitórias e permanentes são diferentes',
        context: 'Repetir um 401 (chave de API errada) para sempre é ruído; desistir de um 503 é perder dados.',
        decision: '5xx, 429 e timeouts são repetidos de 30 s até 30 min; 401/403/422 falham na hora e esperam um retry manual.',
        tradeOff: 'Cada integração precisa classificar os próprios erros.'
      },
      {
        title: 'Sem retry de HTTP em POST',
        context: 'Um timeout depois de o outro lado aceitar um POST criaria um post duplicado se fosse repetido às cegas.',
        decision: 'O retry do Polly fica desligado para métodos não seguros; quem repete é o outbox, que guarda o id externo após o primeiro sucesso.',
        tradeOff: 'Recuperação um pouco mais lenta de uma falha de rede isolada.'
      },
      {
        title: 'URLs canônicas em todo lugar',
        context: 'O mesmo artigo vive neste site, no dev.to, no Medium e no LinkedIn.',
        decision: 'Toda cópia aponta para cá com um link canônico, então os buscadores dão crédito ao original.',
        tradeOff: 'O Medium só suporta isso pela ferramenta de importação.'
      },
      {
        title: 'Um único serviço, não microsserviços',
        context: 'Um autor, poucas requisições por dia.',
        decision: 'Um único serviço ASP.NET Core com fronteiras internas claras (artigos, projetos, publicação, vagas).',
        tradeOff: 'Escalar o worker exigiria SELECT … FOR UPDATE SKIP LOCKED ou uma fila de verdade.'
      }
    ] satisfies Decision[],
    qualityTitle: 'Qualidade e segurança',
    quality: [
      { strong: 'Testes de integração', text: 'rodam o pipeline HTTP e o banco de verdade com clientes falsos de dev.to/Medium e um relógio controlável, então retries e backoff são testados sem esperar.' },
      { strong: 'CI a cada push', text: 'build, testes, verificação de que as migrations do EF Core batem com o modelo e build da imagem Docker.' },
      { strong: 'Acesso ao admin', text: 'uma conta, senha com hash PBKDF2, JWT de vida curta e limite de tentativas de login (5 por minuto).' },
      { strong: 'Segredos criptografados', text: 'o token do LinkedIn é criptografado com ASP.NET Data Protection; chaves de API ficam no ambiente do servidor, nunca no repositório.' },
      { strong: 'Páginas públicas estáticas', text: 'não há servidor para atacar no lado público, e toda página funciona sem JavaScript.' }
    ],
    stackTitle: 'As mesmas ferramentas que uso no trabalho',
    stackHeaders: ['Tema', 'Neste projeto', 'Em produção no trabalho'],
    stack: [
      ['Back-end', 'Minimal APIs em ASP.NET Core no .NET 10', 'Serviços .NET 8 na TOTVS Techfin e na Wake'],
      ['Confiabilidade', 'Outbox transacional, backoff, atualizações idempotentes', 'Fluxos de pagamento com RabbitMQ; Kafka na Wake'],
      ['Dados', 'Migrations do EF Core, consultas indexadas', 'Tuning de SQL Server na Wake e na Dell'],
      ['Front-end', 'Angular com signals e pré-renderização estática', 'Apps Angular na Techfin e na Wake'],
      ['Entrega', 'GitHub Actions, Docker, verificação de migrations', 'GitLab CI/CD, Docker e Kubernetes']
    ],
    costTitle: 'Quanto custa',
    costHeaders: ['Peça', 'Serviço', 'Por mês'],
    cost: [
      ['Site público', 'Cloudflare Pages', 'US$ 0'],
      ['API (Docker)', 'Render, plano gratuito', 'US$ 0'],
      ['Banco de dados', 'Neon (PostgreSQL)', 'US$ 0'],
      ['CI', 'GitHub Actions', 'US$ 0'],
      ['Domínio', 'Registrador a preço de custo', '≈ US$ 1']
    ],
    blogNote: 'Quer as versões longas?',
    blogLink: 'Leia o blog',
    d: {
      public: 'Público', private: 'Privado', visitors: 'Visitantes', visitorsSub: 'recrutadores, leitores', cdnSub: 'HTML + JSON estáticos',
      build: 'Build estático', buildSub: 'pré-render Angular', admin: 'Admin', adminSub: 'SPA Angular', api: 'API ASP.NET Core',
      apiSub: '.NET 10 · Docker', db: 'PostgreSQL', dbSub: 'conteúdo + outbox', worker: 'Worker do outbox', workerSub: 'retries + backoff',
      cross: 'Publicação cruzada', crossSub: 'dev.to · Medium · LinkedIn', hook: 'Deploy hook', hookSub: 'dispara o rebuild',
      deploy: 'deploy', jobs: 'jobs', youAreHere: 'você está aqui',
      saved: 'Artigo salvo', savedSub: '+ jobs, uma transação', pending: 'Pendente', pendingSub: 'esperando a vez',
      completed: 'Concluído', completedSub: 'id externo guardado', failed: 'Falhou', failedSub: '401, 422 ou 6 tentativas',
      success: 'sucesso', permanent: 'erro permanente', transient: 'erro transitório: nova tentativa em 30 s, 1 min, 2 min … 30 min',
      retryNow: '"Tentar de novo" no admin'
    }
  }
} satisfies Record<Lang, unknown>;

/** Explains how this site is built — a small production-style system, documented like one. */
@Component({
  selector: 'app-architecture',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './architecture.html',
  styleUrl: './architecture.scss'
})
export class Architecture {
  protected readonly i18n = inject(I18n);
  protected readonly c = computed(() => CONTENT[this.i18n.lang()]);

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.set({ title: this.c().title, description: this.c().seoDescription, path: '/architecture' }));
  }
}
