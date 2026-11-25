import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn, Routes } from '@angular/router';
import { Article, ArticleSummary, ContentService, Project, ProjectSummary } from './core/content';

const articlesResolver: ResolveFn<ArticleSummary[]> = () => inject(ContentService).listArticles();
const projectsResolver: ResolveFn<ProjectSummary[]> = () => inject(ContentService).listProjects();

const articleResolver: ResolveFn<Article | null> = (route: ActivatedRouteSnapshot) =>
  inject(ContentService).getArticle(route.paramMap.get('slug') ?? '');

const projectResolver: ResolveFn<Project | null> = (route: ActivatedRouteSnapshot) =>
  inject(ContentService).getProject(route.paramMap.get('slug') ?? '');

const notFound = () => import('./pages/not-found/not-found').then(m => m.NotFound);

/** Public pages; mounted at "/" (English) and "/pt" (Portuguese). The language comes from the URL (see I18n). */
const publicPages = (): Routes => [
  {
    path: '',
    loadComponent: () => import('./pages/home/home').then(m => m.Home),
    resolve: { articles: articlesResolver, projects: projectsResolver }
  },
  {
    path: 'projects',
    loadComponent: () => import('./pages/projects/projects').then(m => m.Projects),
    resolve: { projects: projectsResolver }
  },
  {
    path: 'projects/:slug',
    loadComponent: () => import('./pages/project/project').then(m => m.ProjectPage),
    resolve: { project: projectResolver }
  },
  {
    path: 'blog',
    loadComponent: () => import('./pages/blog/blog').then(m => m.Blog),
    resolve: { articles: articlesResolver }
  },
  {
    path: 'blog/:slug',
    loadComponent: () => import('./pages/article/article').then(m => m.ArticlePage),
    resolve: { article: articleResolver }
  },
  {
    path: 'architecture',
    loadComponent: () => import('./pages/architecture/architecture').then(m => m.Architecture)
  }
];

export const routes: Routes = [
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },
  { path: 'pt', children: [...publicPages(), { path: '**', loadComponent: notFound }] },
  ...publicPages(),
  { path: '404', loadComponent: notFound },
  { path: '**', loadComponent: notFound }
];
