/**
 * Profile content for the home page, in English (default, for international recruiters) and Portuguese.
 * Edit freely — no API involved. Projects and articles are managed in the admin area (/admin).
 *
 * Scale figures are public company/platform metrics (TOTVS 2Q26/3Q26 earnings releases, wake.tech),
 * not personal ones: they describe the platforms, never what Bruno did alone. Keep them out of the hero
 * and keep the wording "the platform", never "I processed".
 *
 * The two domains claim only what Bruno confirmed he built or maintained in production (Dec 2026):
 * - Payments (TOTVS Techfin): Pix, cards (acquirer/POS) and boleto; authorization, capture, cancellation,
 *   refund, settlement, payout and reconciliation; idempotency, outbox, ledger, audit trail and reprocessing.
 *   Not chargebacks/disputes, not receivables anticipation.
 * - E-commerce (Wake): products, listings, catalog and price; cart and checkout; orders and stock
 *   reservation; NF-e invoicing; shipping and tracking; cancellation; exchanges and returns; retailer ERP
 *   and marketplace integrations; order routing (OMS); overselling prevention, Black Friday preparation,
 *   idempotent integrations and failure reprocessing. Not payments (a gateway handled them), not
 *   physical-store features.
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

/** A public scale figure of a platform Bruno worked on. */
export interface Figure {
  value: string;
  label: string;
  /** Company the figure belongs to. */
  source: string;
}

export interface FlowStep {
  /** Short name, also drawn on the flow diagram. */
  name: string;
  detail: string;
}

/** A way out of the happy path, drawn as a branch under the diagram. */
export interface FlowExit extends FlowStep {
  /** Handwritten note on when the flow leaves the happy path. */
  when: string;
  /** Where the branch leaves, in steps from the first one: 1.5 is between steps 2 and 3; the last index curls out of the last step. */
  at: number;
  /** Where a dashed arrow rejoins the happy path, in the same units. */
  rejoin?: number;
  mark: 'cancel' | 'return';
}

/** A business domain Bruno knows end to end, shown as a lifecycle on the home page. */
export interface Domain {
  /** Anchor of the domain's flow on the home page. */
  id: string;
  name: string;
  /** Company and years, e.g. "TOTVS Techfin · 2025 – now". */
  where: string;
  intro: string;
  chipsLabel: string;
  chips: string[];
  /** Link from the overview card down to the flow. */
  follow: string;
  flowTitle: string;
  flowAria: string;
  /** The happy path, in order (six steps fit the diagram). */
  steps: FlowStep[];
  exits: FlowExit[];
  concernsTitle: string;
  concerns: FlowStep[];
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
  domains: Domain[];
  figures: Figure[];
  skills: SkillGroup[];
  experience: Experience[];
  now: { updated: string; items: string[] };
  /** Years of experience, for the field notes. */
  experienceSummary: string;
  /** Countries of the teams Bruno worked with daily, for the field notes. */
  teams: string;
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

/** Diagram layout, the same in both languages. */
const paymentExits = {
  cancel: { at: 1.5, mark: 'cancel' },
  refund: { at: 2.5, rejoin: 4.5, mark: 'return' }
} as const;
const orderExits = {
  cancel: { at: 3.5, mark: 'cancel' },
  returned: { at: 5, mark: 'return' }
} as const;

const skillsEn: SkillGroup[] = [
  { name: 'Payments', items: ['Pix', 'Card acquiring & POS', 'Boleto', 'Settlement & payouts', 'Reconciliation', 'Double-entry ledgers'] },
  { name: 'E-commerce', items: ['Orders & OMS', 'Catalog & listings', 'Inventory & reservations', 'Marketplace integrations', 'ERP integrations', 'NF-e invoicing'] },
  { name: 'Backend', items: ['C#', '.NET 8–10', 'ASP.NET Core', 'Entity Framework Core', 'REST APIs', 'xUnit'] },
  { name: 'Architecture', items: ['Microservices', 'RabbitMQ', 'Kafka', 'Clean Architecture', 'Outbox pattern', 'Idempotency', 'Resilience'] },
  { name: 'Frontend', items: ['Angular', 'TypeScript', 'RxJS', 'Signals', 'HTML & SCSS'] },
  { name: 'Data', items: ['SQL Server', 'T-SQL tuning', 'PostgreSQL', 'Redis', 'MongoDB'] },
  { name: 'Cloud & Ops', items: ['Docker', 'Kubernetes', 'GitLab CI/CD', 'GitHub Actions', 'Datadog', 'Grafana'] }
];

export const PROFILES: Record<'en' | 'pt', Profile> = {
  en: {
    ...shared,
    role: 'Senior Software Engineer · Payments & E-commerce · .NET & Angular',
    location: 'São Paulo, Brazil · UTC−3',
    availability: 'Open to remote roles with US/EU teams',
    pitch:
      'I build the backend where money and orders move: Pix, card and boleto payments from authorization to ' +
      'reconciliation at TOTVS Techfin, and five years of catalog, orders, stock and marketplace integrations for an ' +
      'e-commerce platform at Wake.',
    about: [
      'I am a full-stack software engineer with 6+ years of remote experience in C#/.NET, Angular and SQL Server, most of it ' +
        'on systems where a bug costs real money. Today I work on the payments platform of TOTVS Techfin — a joint venture of ' +
        'TOTVS and Itaú Unibanco — on Pix, card and boleto flows from authorization to settlement, payout and reconciliation, ' +
        'integrated with processors such as Fiserv and Shipay.',
      'Before that I spent five years at Wake, an e-commerce platform, on the whole order lifecycle — catalog and listings, ' +
        'checkout, orders and stock, invoicing, shipping and returns — and on the integrations with marketplaces and retailers’ ' +
        'ERPs that had to hold up on Black Friday. My career started at IBM, supporting mission-critical banking middleware for ' +
        'SunTrust Bank, and at Dell — working daily with teams in the US, Germany and Mexico.',
      'When something critical breaks in production, I am usually the one who raises a hand: I like owning a problem from ' +
        'triage to root cause to a regression test. I also enjoy making slow things fast — caching, leaner SQL and ' +
        'asynchronous processing — and keeping CI/CD pipelines green and secure.'
    ],
    domains: [
      {
        id: 'payments',
        name: 'Payments',
        where: 'TOTVS Techfin · 2025 – now',
        intro:
          'The path money takes after someone taps “pay”. I build and maintain each step for Pix, card and boleto ' +
          'payments — the happy path and the ways it fails.',
        chipsLabel: 'rails',
        chips: ['Pix', 'Cards · acquirer & POS', 'Boleto'],
        follow: 'Follow a payment ↓',
        flowTitle: 'The life of a payment',
        flowAria:
          'Diagram of a payment’s life: created, authorized, captured, settled, paid out and reconciled. ' +
          'Before the money moves it can be cancelled; after it moves it can be refunded, and refunds are reconciled too.',
        steps: [
          {
            name: 'Created',
            detail: 'A charge, Pix QR code or boleto is born with an idempotency key and saved before any external call, so a retry can never charge twice.'
          },
          {
            name: 'Authorized',
            detail: 'The acquirer or processor answers yes, no — or nothing at all. A timeout means “unknown”, not “declined”: query the status before deciding.'
          },
          {
            name: 'Captured',
            detail: 'The money is committed: card captured, Pix received, boleto paid. Confirmations arrive by webhook or message, sometimes twice, sometimes out of order.'
          },
          {
            name: 'Settled',
            detail: 'Funds move between institutions on each rail’s schedule — instantly for Pix, after clearing for boleto, on the acquirer’s calendar for cards — net of fees.'
          },
          {
            name: 'Paid out',
            detail: 'The merchant’s share is transferred and posted as ledger entries, so every balance closes to the cent.'
          },
          {
            name: 'Reconciled',
            detail: 'Our records are matched line by line with acquirer and bank reports. A difference becomes an alert and a ticket, not a month-end surprise.'
          }
        ],
        exits: [
          {
            ...paymentExits.cancel,
            name: 'Cancelled',
            when: 'before the money moves',
            detail: 'Release the authorization, void the charge or cancel the boleto. Nothing moved, so nothing has to go back.'
          },
          {
            ...paymentExits.refund,
            name: 'Refunded',
            when: 'after it moved',
            detail: 'A full or partial refund (card refund, Pix return) posted as new ledger entries — old ones are never edited — and carried into payout and reconciliation.'
          }
        ],
        concernsTitle: 'What keeps the money right',
        concerns: [
          {
            name: 'Idempotency',
            detail: 'Idempotency keys on every create, deduplication on every consumer and webhook. Running a step twice never moves money twice.'
          },
          {
            name: 'Consistency',
            detail: 'Status change and outgoing event saved in one database transaction (outbox), so nothing is lost between the database and the message broker.'
          },
          {
            name: 'Ledger & balances',
            detail: 'Money recorded as double-entry ledger entries; balances are derived and must close. A correction is a new entry, never an edit.'
          },
          {
            name: 'Retries & failures',
            detail: 'Retries with backoff only where repeating is safe; dead-letter queues and manual reprocessing for everything else.'
          },
          {
            name: 'Audit trail',
            detail: 'Every status change stored with when, why and what triggered it, so any transaction can be explained to support, finance or an auditor.'
          },
          {
            name: 'Async & observability',
            detail: 'Processors, webhooks and the ERP kept off the request path with RabbitMQ; Datadog and Grafana to follow one payment across services.'
          }
        ]
      },
      {
        id: 'e-commerce',
        name: 'E-commerce',
        where: 'Wake · 2020 – 2025',
        intro:
          'Five years on the path an order takes, from product listing to the customer’s door — across the online store, ' +
          'four marketplaces and the retailer’s ERP, and through Black Friday peaks.',
        chipsLabel: 'channels',
        chips: ['Online store', 'Marketplaces', 'Retailer ERP'],
        follow: 'Follow an order ↓',
        flowTitle: 'The life of an order',
        flowAria:
          'Diagram of an order’s life: listed, checkout, placed, routed, invoiced and delivered. ' +
          'Before invoicing it can be cancelled; after delivery it can be exchanged or returned.',
        steps: [
          {
            name: 'Listed',
            detail: 'Products, SKUs, prices and promotions are created and edited once, then published as listings on the store and on each marketplace, each with its own rules.'
          },
          {
            name: 'Checkout',
            detail: 'Cart, shipping quote and coupons become one order request. A double click or a retried request must still produce a single order.'
          },
          {
            name: 'Placed',
            detail: 'The order is saved and its stock reserved in the same step; it moves on once the payment is approved.'
          },
          {
            name: 'Routed',
            detail: 'Order management picks the warehouse or stock location that will fulfil it, so the order ships from where the stock really is.'
          },
          {
            name: 'Invoiced',
            detail: 'The NF-e (Brazil’s electronic invoice) is issued and the reservation becomes a real stock deduction.'
          },
          {
            name: 'Delivered',
            detail: 'Handed to the carrier and tracked to the door; every status flows back to the store, the marketplace and the retailer’s ERP.'
          }
        ],
        exits: [
          {
            ...orderExits.cancel,
            name: 'Cancelled',
            when: 'before invoicing',
            detail: 'The reservation is released and the item is back on sale on every channel at once; the marketplace and the ERP get the cancellation too.'
          },
          {
            ...orderExits.returned,
            name: 'Returned',
            when: 'after delivery',
            detail: 'Exchange or return: the item comes back, re-enters stock if it can be sold again, and the order and its marketplace are updated.'
          }
        ],
        concernsTitle: 'What keeps orders and stock right',
        concerns: [
          {
            name: 'No overselling',
            detail: 'Stock reserved atomically, with row versions or locks: two buyers never get the last unit, even at peak.'
          },
          {
            name: 'Channels in sync',
            detail: 'Orders, stock and prices kept in step across the store, Amazon, Mercado Livre, Magazine Luiza, Via Varejo and the retailer’s ERP, in near real time.'
          },
          {
            name: 'Idempotent integrations',
            detail: 'A marketplace order or webhook delivered twice becomes one order, not two: external ids are deduplication keys.'
          },
          {
            name: 'Failure reprocessing',
            detail: 'Failed syncs go to dead-letter queues with retries and reprocessing, so a stock update can be late but never lost.'
          },
          {
            name: 'Ready for Black Friday',
            detail: 'Load tests, scaling ahead of the peak and deploy freezes; heavy work moved to Kafka and RabbitMQ consumers, off the request path.'
          },
          {
            name: 'Fast reads',
            detail: 'Redis caching and lean SQL Server queries for the catalog and order screens that take the most traffic.'
          }
        ]
      }
    ],
    figures: [
      { value: 'R$3B+', label: 'Pix volume in Q3 2026', source: 'TOTVS Techfin' },
      { value: '5.5M', label: 'transactions in a record month', source: 'TOTVS Techfin' },
      { value: '600+', label: 'online stores running on the platform', source: 'Wake' },
      { value: '22k+', label: 'orders in one hour for a single retailer, Black Friday 2025', source: 'Wake' }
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
          'Payments platform embedded in the TOTVS ERP: Pix, cards, boleto, receivables and settlements. ' +
          'Platform scale (public company figures): R$3B+ in Pix in Q3 2026; a record 5.5M transactions in one month.',
        highlights: [
          'Build .NET 8 APIs and Angular features end to end across the transaction lifecycle — authorization, capture, ' +
            'cancellation, refund, settlement, payout and reconciliation — for Pix, card and boleto.',
          'Integrate payment processors (Fiserv, Shipay), including POS card-machine transaction flows.',
          'Keep money flows correct under failure: idempotent handlers, a transactional outbox with RabbitMQ, ledger entries, ' +
            'an audit trail of every status change and safe reprocessing.',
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
          'Platform scale (public company figures): on Black Friday 2025, 22,000+ orders in one hour for a single retailer, ' +
          'with a 37 ms average response time at peak.',
        highlights: [
          'Built backend services across the order lifecycle — catalog and listings, checkout, orders, stock, NF-e invoicing, ' +
            'shipping, cancellations and returns — part of the platform that carried enterprise retailers through Black Friday peaks.',
          'Built integrations with Amazon, Mercado Livre, Magazine Luiza, Via Varejo and retailers’ ERPs for near-real-time ' +
            'order, stock and price sync: idempotent, with dead-letter queues and reprocessing.',
          'Kept stock consistent under load: atomic reservations against overselling and order routing to the right stock location.',
          'Got ready for Black Friday with load tests, scaling ahead of the peak and deploy freezes, moving heavy workloads to ' +
            'Kafka and RabbitMQ consumers.',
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
      updated: 'December 2026',
      items: [
        'Working on Pix, card and boleto flows, from authorization to reconciliation, at TOTVS Techfin.',
        'Turning this site into a small product: case studies, cross-posting and a job radar.',
        'Looking for a senior remote role with a US or European team.',
        'Off the keyboard: astronomy, abstract art and filling sketchbooks.'
      ]
    },
    experienceSummary: '6+ years, remote since 2020',
    teams: 'US, Germany, Mexico',
    languages: ['Portuguese (native)', 'English (professional)'],
    education: 'Facens — Sorocaba Engineering School'
  },

  pt: {
    ...shared,
    role: 'Engenheiro de Software Sênior · Pagamentos e E-commerce · .NET e Angular',
    location: 'São Paulo, Brasil · UTC−3',
    availability: 'Aberto a vagas remotas com times dos EUA e da Europa',
    pitch:
      'Construo o back-end por onde passam dinheiro e pedidos: pagamentos com Pix, cartão e boleto, da autorização à ' +
      'conciliação, na TOTVS Techfin, e cinco anos de catálogo, pedidos, estoque e integrações com marketplaces numa ' +
      'plataforma de e-commerce, na Wake.',
    about: [
      'Sou engenheiro de software full stack, com mais de 6 anos de experiência remota em C#/.NET, Angular e SQL Server, quase ' +
        'sempre em sistemas onde um bug custa dinheiro de verdade. Hoje trabalho na plataforma de pagamentos da TOTVS Techfin — ' +
        'joint venture da TOTVS com o Itaú Unibanco — com fluxos de Pix, cartão e boleto da autorização à liquidação, ao repasse ' +
        'e à conciliação, integrada a processadoras como Fiserv e Shipay.',
      'Antes disso passei cinco anos na Wake, uma plataforma de e-commerce, trabalhando em todo o ciclo do pedido — catálogo e ' +
        'anúncios, checkout, pedidos e estoque, faturamento, envio e devoluções — e nas integrações com marketplaces e ERPs dos ' +
        'lojistas que precisavam aguentar a Black Friday. Comecei a carreira na IBM, dando suporte a middleware bancário de ' +
        'missão crítica do SunTrust Bank, e na Dell — trabalhando todos os dias com times dos EUA, da Alemanha e do México.',
      'Quando algo crítico quebra em produção, normalmente sou eu quem levanta a mão: gosto de assumir o problema da triagem à ' +
        'causa raiz e ao teste de regressão. Também gosto de deixar rápido o que é lento — cache, SQL mais enxuto e processamento ' +
        'assíncrono — e de manter os pipelines de CI/CD verdes e seguros.'
    ],
    domains: [
      {
        id: 'payments',
        name: 'Pagamentos',
        where: 'TOTVS Techfin · 2025 – hoje',
        intro:
          'O caminho que o dinheiro faz depois que alguém toca em “pagar”. Construo e mantenho cada etapa para pagamentos ' +
          'com Pix, cartão e boleto — o caminho feliz e as formas como ele falha.',
        chipsLabel: 'meios',
        chips: ['Pix', 'Cartão · adquirente e POS', 'Boleto'],
        follow: 'Siga um pagamento ↓',
        flowTitle: 'A vida de um pagamento',
        flowAria:
          'Diagrama da vida de um pagamento: criado, autorizado, capturado, liquidado, repassado e conciliado. ' +
          'Antes de o dinheiro se mover ele pode ser cancelado; depois, pode ser estornado, e o estorno também é conciliado.',
        steps: [
          {
            name: 'Criado',
            detail: 'A cobrança, o QR Code Pix ou o boleto nasce com uma chave de idempotência e é gravado antes de qualquer chamada externa: um retry nunca cobra duas vezes.'
          },
          {
            name: 'Autorizado',
            detail: 'A adquirente ou a processadora responde sim, não — ou nada. Timeout significa “desconhecido”, não “negado”: consulte o status antes de decidir.'
          },
          {
            name: 'Capturado',
            detail: 'O dinheiro é comprometido: cartão capturado, Pix recebido, boleto pago. As confirmações chegam por webhook ou mensagem, às vezes duplicadas, às vezes fora de ordem.'
          },
          {
            name: 'Liquidado',
            detail: 'Os recursos passam entre instituições no prazo de cada meio — na hora no Pix, após a compensação no boleto, na agenda da adquirente no cartão — já descontadas as taxas.'
          },
          {
            name: 'Repassado',
            detail: 'A parte do lojista é transferida e registrada em lançamentos no ledger, para que todo saldo feche no centavo.'
          },
          {
            name: 'Conciliado',
            detail: 'Nossos registros são batidos linha a linha com os relatórios da adquirente e do banco. Diferença vira alerta e chamado, não surpresa no fechamento do mês.'
          }
        ],
        exits: [
          {
            ...paymentExits.cancel,
            name: 'Cancelado',
            when: 'antes de o dinheiro se mover',
            detail: 'Libera a autorização, cancela a cobrança ou dá baixa no boleto. Nada se moveu, então nada precisa voltar.'
          },
          {
            ...paymentExits.refund,
            name: 'Estornado',
            when: 'depois que ele se moveu',
            detail: 'Estorno total ou parcial (no cartão ou devolução Pix) registrado com novos lançamentos no ledger — os antigos nunca são editados — e refletido no repasse e na conciliação.'
          }
        ],
        concernsTitle: 'O que mantém o dinheiro certo',
        concerns: [
          {
            name: 'Idempotência',
            detail: 'Chave de idempotência em toda criação, deduplicação em todo consumidor e webhook. Rodar um passo duas vezes nunca move dinheiro duas vezes.'
          },
          {
            name: 'Consistência',
            detail: 'Mudança de status e evento de saída gravados na mesma transação do banco (outbox): nada se perde entre o banco e o broker de mensagens.'
          },
          {
            name: 'Ledger e saldos',
            detail: 'Dinheiro registrado em lançamentos de partida dobrada; o saldo é derivado e precisa fechar. Correção é um novo lançamento, nunca uma edição.'
          },
          {
            name: 'Retries e falhas',
            detail: 'Retry com backoff só onde repetir é seguro; fila de dead letter e reprocessamento manual para todo o resto.'
          },
          {
            name: 'Trilha de auditoria',
            detail: 'Toda mudança de status gravada com quando, por quê e o que a disparou: qualquer transação pode ser explicada ao suporte, ao financeiro ou a um auditor.'
          },
          {
            name: 'Mensageria e observabilidade',
            detail: 'Processadoras, webhooks e o ERP fora do caminho da requisição com RabbitMQ; Datadog e Grafana para seguir um pagamento entre serviços.'
          }
        ]
      },
      {
        id: 'e-commerce',
        name: 'E-commerce',
        where: 'Wake · 2020 – 2025',
        intro:
          'Cinco anos no caminho que um pedido faz, do anúncio à porta do cliente — passando pela loja online, quatro ' +
          'marketplaces e o ERP do lojista, e pelos picos de Black Friday.',
        chipsLabel: 'canais',
        chips: ['Loja online', 'Marketplaces', 'ERP do lojista'],
        follow: 'Siga um pedido ↓',
        flowTitle: 'A vida de um pedido',
        flowAria:
          'Diagrama da vida de um pedido: anunciado, checkout, criado, roteado, faturado e entregue. ' +
          'Antes de faturar ele pode ser cancelado; depois da entrega, pode ser trocado ou devolvido.',
        steps: [
          {
            name: 'Anunciado',
            detail: 'Produtos, SKUs, preços e promoções são criados e editados uma vez e publicados como anúncios na loja e em cada marketplace, cada um com suas regras.'
          },
          {
            name: 'Checkout',
            detail: 'Carrinho, cotação de frete e cupons viram um único pedido. Clique duplo ou requisição repetida continuam gerando um pedido só.'
          },
          {
            name: 'Criado',
            detail: 'O pedido é gravado e o estoque reservado no mesmo passo; ele segue quando o pagamento é aprovado.'
          },
          {
            name: 'Roteado',
            detail: 'A gestão de pedidos (OMS) escolhe o centro de distribuição ou local de estoque que vai atendê-lo, para o pedido sair de onde o estoque realmente está.'
          },
          {
            name: 'Faturado',
            detail: 'A NF-e é emitida e a reserva vira baixa real de estoque.'
          },
          {
            name: 'Entregue',
            detail: 'Vai para a transportadora e é rastreado até a porta; cada status volta para a loja, o marketplace e o ERP do lojista.'
          }
        ],
        exits: [
          {
            ...orderExits.cancel,
            name: 'Cancelado',
            when: 'antes de faturar',
            detail: 'A reserva é liberada e o item volta à venda em todos os canais de uma vez; o marketplace e o ERP também recebem o cancelamento.'
          },
          {
            ...orderExits.returned,
            name: 'Devolvido',
            when: 'depois da entrega',
            detail: 'Troca ou devolução: o item volta, reentra no estoque se puder ser vendido de novo, e o pedido e o marketplace são atualizados.'
          }
        ],
        concernsTitle: 'O que mantém pedidos e estoque certos',
        concerns: [
          {
            name: 'Sem overselling',
            detail: 'Estoque reservado de forma atômica, com versão de linha ou lock: dois compradores nunca levam a última unidade, nem no pico.'
          },
          {
            name: 'Canais em sincronia',
            detail: 'Pedidos, estoque e preços alinhados entre a loja, Amazon, Mercado Livre, Magazine Luiza, Via Varejo e o ERP do lojista, quase em tempo real.'
          },
          {
            name: 'Integrações idempotentes',
            detail: 'Pedido ou webhook de marketplace entregue duas vezes vira um pedido, não dois: o id externo é a chave de deduplicação.'
          },
          {
            name: 'Reprocessamento de falhas',
            detail: 'Sincronização que falha vai para fila de dead letter com retry e reprocessamento: uma atualização de estoque pode atrasar, mas não se perde.'
          },
          {
            name: 'Pronto para a Black Friday',
            detail: 'Testes de carga, escala antes do pico e congelamento de deploy; trabalho pesado em consumidores Kafka e RabbitMQ, fora do caminho da requisição.'
          },
          {
            name: 'Leitura rápida',
            detail: 'Cache em Redis e consultas enxutas no SQL Server para as telas de catálogo e pedidos que recebem mais tráfego.'
          }
        ]
      }
    ],
    figures: [
      { value: 'R$ 3 bi+', label: 'em Pix no 3º tri de 2026', source: 'TOTVS Techfin' },
      { value: '5,5 mi', label: 'transações num mês recorde', source: 'TOTVS Techfin' },
      { value: '600+', label: 'lojas online rodando na plataforma', source: 'Wake' },
      { value: '22 mil+', label: 'pedidos em uma hora para um único varejista, Black Friday 2025', source: 'Wake' }
    ],
    skills: [
      { name: 'Pagamentos', items: ['Pix', 'Adquirência de cartão e POS', 'Boleto', 'Liquidação e repasse', 'Conciliação', 'Ledger de partida dobrada'] },
      { name: 'E-commerce', items: ['Pedidos e OMS', 'Catálogo e anúncios', 'Estoque e reservas', 'Integração com marketplaces', 'Integração com ERP', 'Faturamento (NF-e)'] },
      { name: 'Back-end', items: skillsEn[2].items },
      { name: 'Arquitetura', items: ['Microsserviços', 'RabbitMQ', 'Kafka', 'Clean Architecture', 'Padrão outbox', 'Idempotência', 'Resiliência'] },
      { name: 'Front-end', items: skillsEn[4].items },
      { name: 'Dados', items: ['SQL Server', 'Tuning de T-SQL', 'PostgreSQL', 'Redis', 'MongoDB'] },
      { name: 'Cloud e operação', items: skillsEn[6].items }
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
          'Plataforma de pagamentos integrada ao ERP da TOTVS: Pix, cartões, boleto, recebíveis e liquidações. ' +
          'Escala da plataforma (números públicos da empresa): mais de R$ 3 bi em Pix no 3º tri de 2026; recorde de ' +
          '5,5 milhões de transações em um único mês.',
        highlights: [
          'Desenvolvo de ponta a ponta APIs .NET 8 e funcionalidades Angular em todo o ciclo da transação — autorização, captura, ' +
            'cancelamento, estorno, liquidação, repasse e conciliação — para Pix, cartão e boleto.',
          'Integro processadoras de pagamento (Fiserv, Shipay), incluindo fluxos de maquininhas (POS).',
          'Mantenho os fluxos de dinheiro corretos sob falha: handlers idempotentes, outbox transacional com RabbitMQ, ' +
            'lançamentos em ledger, trilha de auditoria de cada mudança de status e reprocessamento seguro.',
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
          'Escala da plataforma (números públicos da empresa): na Black Friday 2025, mais de 22 mil pedidos em uma hora ' +
          'para um único varejista, com 37 ms de resposta média no pico.',
        highlights: [
          'Construí serviços em todo o ciclo do pedido — catálogo e anúncios, checkout, pedidos, estoque, faturamento (NF-e), ' +
            'envio, cancelamentos e devoluções — parte da plataforma que sustentou grandes varejistas nos picos de Black Friday.',
          'Construí integrações com Amazon, Mercado Livre, Magazine Luiza, Via Varejo e ERPs dos lojistas para sincronizar ' +
            'pedidos, estoque e preços quase em tempo real: idempotentes, com filas de dead letter e reprocessamento.',
          'Mantive o estoque consistente sob carga: reservas atômicas contra overselling e roteamento do pedido para o local de estoque certo.',
          'Preparei a Black Friday com testes de carga, escala antes do pico e congelamento de deploy, levando cargas pesadas ' +
            'para consumidores Kafka e RabbitMQ.',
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
      updated: 'dezembro de 2026',
      items: [
        'Trabalhando em fluxos de Pix, cartão e boleto, da autorização à conciliação, na TOTVS Techfin.',
        'Transformando este site num pequeno produto: estudos de caso, publicação cruzada e um radar de vagas.',
        'Procurando uma vaga sênior remota com time dos EUA ou da Europa.',
        'Longe do teclado: astronomia, arte abstrata e cadernos de desenho.'
      ]
    },
    experienceSummary: '6+ anos, remoto desde 2020',
    teams: 'EUA, Alemanha, México',
    languages: ['Português (nativo)', 'Inglês (profissional)'],
    education: 'Facens — Faculdade de Engenharia de Sorocaba'
  }
};

/** English profile; used where the language does not matter (structured data, defaults). */
export const PROFILE = PROFILES.en;
