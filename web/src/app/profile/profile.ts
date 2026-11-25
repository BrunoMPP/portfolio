/**
 * Profile content for the home page, in English (default, for international recruiters) and Portuguese.
 * Edit freely — no API involved. Projects and articles are managed in the admin area (/admin).
 *
 * Scale figures are public company/platform metrics (TOTVS 2Q26/3Q26 earnings releases, wake.tech),
 * not personal ones. Keep the wording "the platform", never "I processed".
 */
export interface Experience {
  company: string;
  /** Short label for the career constellation. */
  short: string;
  /** Year the role started, used to place the star on the constellation. */
  year: number;
  role: string;
  period: string;
  location: string;
  context?: string;
  highlights: string[];
  stack: string[];
}

export interface SkillGroup {
  name: string;
  items: string[];
}

export interface Figure {
  value: string;
  label: string;
}

export interface Profile {
  name: string;
  firstName: string;
  role: string;
  location: string;
  availability: string;
  pitch: string;
  about: string[];
  /** Put your photo in web/public/images (e.g. bruno.jpg) and set '/images/bruno.jpg'. Empty shows a drawn moon. */
  photo: string;
  links: { github: string; linkedin: string; email: string; resume: string };
  figures: Figure[];
  skills: SkillGroup[];
  experience: Experience[];
  now: { updated: string; items: string[] };
  languages: string[];
  education: string;
}

const shared = {
  name: 'Bruno Magalhães',
  firstName: 'Bruno',
  photo: '',
  links: {
    // TODO: fill in. An empty value hides the link.
    github: '',
    linkedin: 'https://www.linkedin.com/in/brunomagalhaespp/',
    email: '',
    resume: ''
  }
};

const skillsEn: SkillGroup[] = [
  { name: 'Backend', items: ['C#', '.NET 8–10', 'ASP.NET Core', 'Entity Framework Core', 'REST APIs', 'xUnit'] },
  { name: 'Architecture', items: ['Microservices', 'RabbitMQ', 'Kafka', 'Clean Architecture', 'Outbox pattern', 'Resilience'] },
  { name: 'Frontend', items: ['Angular', 'TypeScript', 'RxJS', 'Signals', 'HTML & SCSS'] },
  { name: 'Data', items: ['SQL Server', 'T-SQL tuning', 'PostgreSQL', 'Redis', 'MongoDB'] },
  { name: 'Cloud & Ops', items: ['Docker', 'Kubernetes', 'GitLab CI/CD', 'GitHub Actions', 'Datadog', 'Grafana'] }
];

export const PROFILES: Record<'en' | 'pt', Profile> = {
  en: {
    ...shared,
    role: 'Senior Software Engineer · .NET & Angular',
    location: 'São Paulo, Brazil · UTC−3',
    availability: 'Open to remote roles with US/EU teams',
    pitch:
      'I build the backend systems that move money and orders — .NET services and Angular apps for a Pix platform ' +
      'processing R$3B+ per quarter (TOTVS Techfin, an Itaú joint venture) and an e-commerce platform that carried ' +
      'retailers through Black Friday peaks of 22,000+ orders per hour (Wake).',
    about: [
      'I am a full-stack software engineer with 6+ years of remote experience in C#/.NET, Angular and SQL Server. ' +
        'Today I work on the payments platform behind TOTVS Techfin — a joint venture of TOTVS and Itaú Unibanco — covering ' +
        'Pix, card transactions, receivables and settlements, integrated with processors such as Fiserv and Shipay.',
      'Before that I spent five years at Wake, an e-commerce platform powering 600+ online stores, building order, inventory ' +
        'and marketplace services (Amazon, Mercado Livre) that had to survive Black Friday. My career started at IBM and Dell, ' +
        'working daily with teams in the US, Germany and Mexico.',
      'When something critical breaks in production, I am usually the one who raises a hand: I like owning a problem from ' +
        'triage to root cause to a regression test. I also enjoy making slow things fast — caching, leaner SQL and ' +
        'asynchronous processing — and keeping CI/CD pipelines green and secure.'
    ],
    figures: [
      { value: 'R$3B+', label: 'Pix volume per quarter on the platform I work on' },
      { value: '22k+', label: 'orders in one hour on Black Friday at Wake' },
      { value: '6+ yrs', label: 'shipping .NET and Angular, remotely' },
      { value: '3', label: 'countries I worked with daily: US, Germany, Mexico' }
    ],
    skills: skillsEn,
    experience: [
      {
        company: 'act digital → TOTVS Techfin (TOTVS + Itaú)',
        short: 'TOTVS Techfin',
        year: 2025,
        role: 'Full Stack Developer · .NET + Angular',
        period: 'Dec 2025 — Present',
        location: 'Remote',
        context:
          'Payments platform embedded in the TOTVS ERP: Pix, card transactions, receivables and settlements. ' +
          'Pix volume: R$3B+ in Q3 2026; record of 5.5M transactions in a single month.',
        highlights: [
          'Build .NET 8 APIs and Angular features end-to-end for Pix, payment and receivables flows.',
          'Integrate payment processors (Fiserv, Shipay), including POS card-machine transaction flows.',
          'Design asynchronous processing with RabbitMQ in a Clean Architecture microservices landscape.',
          'Own critical production issues: triage with Datadog and Grafana, root cause, fix and regression test.',
          'Ship every change with unit and regression tests (xUnit), using AI coding assistants to speed up test writing.'
        ],
        stack: ['.NET 8', 'C#', 'Angular', 'SQL Server', 'RabbitMQ', 'Kubernetes', 'Datadog']
      },
      {
        company: 'Wake',
        short: 'Wake',
        year: 2020,
        role: '.NET Developer',
        period: 'Oct 2020 — Dec 2025',
        location: 'Remote',
        context:
          'E-commerce platform powering 600+ online stores and ~2,000 integrated physical stores. ' +
          'Black Friday 2025: 22,000+ orders in one hour for a single retailer, 37 ms average response time at peak.',
        highlights: [
          'Built backend services for orders, inventory and catalog that carried enterprise retailers through Black Friday peaks.',
          'Built marketplace integrations with Amazon, Mercado Livre, Magazine Luiza and Via Varejo for near-real-time order and stock sync.',
          'Moved heavy workloads to asynchronous processing with Kafka and RabbitMQ, decoupling services under load.',
          'Sped up slow screens and APIs with Redis caching and SQL Server tuning — queries that fetch only what the screen needs.',
          'Fixed and sped up GitLab CI/CD pipelines, including dependency upgrades to remediate CVEs that were blocking releases.'
        ],
        stack: ['C#', '.NET', 'Angular', 'SQL Server', 'Kafka', 'Redis', 'GitLab CI/CD']
      },
      {
        company: 'Dell Technologies',
        short: 'Dell',
        year: 2019,
        role: '.NET Developer (Intern)',
        period: 'Jul 2019 — Oct 2020',
        location: 'Hortolândia, Brazil',
        highlights: [
          'Worked on an international project with teams in the USA and Germany.',
          'Built ASP.NET MVC features, ETL processes for retail data and SQL Server jobs; integrated internal systems with Google BigQuery.'
        ],
        stack: ['C#', 'ASP.NET MVC', 'SQL Server', 'BigQuery']
      },
      {
        company: 'IBM (client: SunTrust Bank)',
        short: 'IBM',
        year: 2017,
        role: 'SysOps Analyst (Intern)',
        period: 'Mar 2017 — Feb 2019',
        location: 'Hortolândia, Brazil',
        highlights: [
          'Supported mission-critical banking middleware on Linux, Unix and Windows Server with US and Mexico teams.'
        ],
        stack: ['Linux', 'Windows Server', 'VMware']
      }
    ],
    // TODO: review — keep it honest and update it every few months.
    now: {
      updated: 'November 2026',
      items: [
        'Building Pix and receivables features at TOTVS Techfin.',
        'Turning this site into a small product: case studies, cross-posting and a job radar.',
        'Looking for a senior remote role with a US or European team.',
        'Off the keyboard: astronomy, abstract art and filling sketchbooks.'
      ]
    },
    languages: ['Portuguese (native)', 'English (professional)'],
    education: 'Facens — Sorocaba Engineering School'
  },

  pt: {
    ...shared,
    role: 'Engenheiro de Software Sênior · .NET e Angular',
    location: 'São Paulo, Brasil · UTC−3',
    availability: 'Aberto a vagas remotas com times dos EUA e da Europa',
    pitch:
      'Construo os sistemas de back-end que movimentam dinheiro e pedidos — serviços .NET e apps Angular para uma plataforma ' +
      'de Pix que processa mais de R$ 3 bi por trimestre (TOTVS Techfin, joint venture com o Itaú) e para uma plataforma de ' +
      'e-commerce que segurou picos de Black Friday de mais de 22 mil pedidos por hora (Wake).',
    about: [
      'Sou engenheiro de software full stack, com mais de 6 anos de experiência remota em C#/.NET, Angular e SQL Server. ' +
        'Hoje trabalho na plataforma de pagamentos da TOTVS Techfin — joint venture da TOTVS com o Itaú Unibanco — com Pix, ' +
        'cartões, recebíveis e liquidações, integrada a processadoras como Fiserv e Shipay.',
      'Antes disso passei cinco anos na Wake, uma plataforma de e-commerce com mais de 600 lojas online, construindo serviços de ' +
        'pedidos, estoque e marketplaces (Amazon, Mercado Livre) que precisavam aguentar a Black Friday. Comecei a carreira na IBM ' +
        'e na Dell, trabalhando todos os dias com times dos EUA, da Alemanha e do México.',
      'Quando algo crítico quebra em produção, normalmente sou eu quem levanta a mão: gosto de assumir o problema da triagem à ' +
        'causa raiz e ao teste de regressão. Também gosto de deixar rápido o que é lento — cache, SQL mais enxuto e processamento ' +
        'assíncrono — e de manter os pipelines de CI/CD verdes e seguros.'
    ],
    figures: [
      { value: 'R$ 3 bi+', label: 'em Pix por trimestre na plataforma em que trabalho' },
      { value: '22 mil+', label: 'pedidos em uma hora na Black Friday da Wake' },
      { value: '6+ anos', label: 'entregando .NET e Angular, remoto' },
      { value: '3', label: 'países com quem trabalhei diariamente: EUA, Alemanha, México' }
    ],
    skills: [
      { name: 'Back-end', items: skillsEn[0].items },
      { name: 'Arquitetura', items: ['Microsserviços', 'RabbitMQ', 'Kafka', 'Clean Architecture', 'Padrão outbox', 'Resiliência'] },
      { name: 'Front-end', items: skillsEn[2].items },
      { name: 'Dados', items: ['SQL Server', 'Tuning de T-SQL', 'PostgreSQL', 'Redis', 'MongoDB'] },
      { name: 'Cloud e operação', items: skillsEn[4].items }
    ],
    experience: [
      {
        company: 'act digital → TOTVS Techfin (TOTVS + Itaú)',
        short: 'TOTVS Techfin',
        year: 2025,
        role: 'Desenvolvedor Full Stack · .NET + Angular',
        period: 'dez 2025 — atual',
        location: 'Remoto',
        context:
          'Plataforma de pagamentos integrada ao ERP da TOTVS: Pix, cartões, recebíveis e liquidações. ' +
          'Volume de Pix: mais de R$ 3 bi no 3º tri de 2026; recorde de 5,5 milhões de transações em um único mês.',
        highlights: [
          'Desenvolvo de ponta a ponta APIs .NET 8 e funcionalidades Angular para fluxos de Pix, pagamentos e recebíveis.',
          'Integro processadoras de pagamento (Fiserv, Shipay), incluindo fluxos de maquininhas (POS).',
          'Desenho processamento assíncrono com RabbitMQ em microsserviços com Clean Architecture.',
          'Assumo incidentes críticos em produção: triagem com Datadog e Grafana, causa raiz, correção e teste de regressão.',
          'Entrego cada mudança com testes unitários e de regressão (xUnit), usando assistentes de IA para acelerar a escrita dos testes.'
        ],
        stack: ['.NET 8', 'C#', 'Angular', 'SQL Server', 'RabbitMQ', 'Kubernetes', 'Datadog']
      },
      {
        company: 'Wake',
        short: 'Wake',
        year: 2020,
        role: 'Desenvolvedor .NET',
        period: 'out 2020 — dez 2025',
        location: 'Remoto',
        context:
          'Plataforma de e-commerce com mais de 600 lojas online e cerca de 2 mil lojas físicas integradas. ' +
          'Black Friday 2025: mais de 22 mil pedidos em uma hora para um único varejista, 37 ms de resposta média no pico.',
        highlights: [
          'Construí serviços de pedidos, estoque e catálogo que sustentaram grandes varejistas nos picos de Black Friday.',
          'Construí integrações com Amazon, Mercado Livre, Magazine Luiza e Via Varejo para sincronizar pedidos e estoque quase em tempo real.',
          'Levei cargas pesadas para processamento assíncrono com Kafka e RabbitMQ, desacoplando serviços sob carga.',
          'Acelerei telas e APIs lentas com cache em Redis e tuning de SQL Server — consultas que trazem só o que a tela precisa.',
          'Corrigi e acelerei pipelines de GitLab CI/CD, incluindo atualizações de dependências para corrigir CVEs que bloqueavam releases.'
        ],
        stack: ['C#', '.NET', 'Angular', 'SQL Server', 'Kafka', 'Redis', 'GitLab CI/CD']
      },
      {
        company: 'Dell Technologies',
        short: 'Dell',
        year: 2019,
        role: 'Desenvolvedor .NET (estágio)',
        period: 'jul 2019 — out 2020',
        location: 'Hortolândia, Brasil',
        highlights: [
          'Trabalhei num projeto internacional com times dos EUA e da Alemanha.',
          'Desenvolvi funcionalidades em ASP.NET MVC, processos de ETL para dados de varejo e jobs de SQL Server; integrei sistemas internos ao Google BigQuery.'
        ],
        stack: ['C#', 'ASP.NET MVC', 'SQL Server', 'BigQuery']
      },
      {
        company: 'IBM (cliente: SunTrust Bank)',
        short: 'IBM',
        year: 2017,
        role: 'Analista de SysOps (estágio)',
        period: 'mar 2017 — fev 2019',
        location: 'Hortolândia, Brasil',
        highlights: [
          'Dei suporte a middleware bancário de missão crítica em Linux, Unix e Windows Server com times dos EUA e do México.'
        ],
        stack: ['Linux', 'Windows Server', 'VMware']
      }
    ],
    now: {
      updated: 'novembro de 2026',
      items: [
        'Construindo funcionalidades de Pix e recebíveis na TOTVS Techfin.',
        'Transformando este site num pequeno produto: estudos de caso, publicação cruzada e um radar de vagas.',
        'Procurando uma vaga sênior remota com time dos EUA ou da Europa.',
        'Longe do teclado: astronomia, arte abstrata e cadernos de desenho.'
      ]
    },
    languages: ['Português (nativo)', 'Inglês (profissional)'],
    education: 'Facens — Faculdade de Engenharia de Sorocaba'
  }
};

/** English profile; used where the language does not matter (structured data, defaults). */
export const PROFILE = PROFILES.en;
