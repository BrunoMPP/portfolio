import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { Routes } from '@angular/router';
import { AdminApi } from './admin-api';
import { authGuard, authInterceptor } from './auth';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    providers: [provideHttpClient(withFetch(), withInterceptors([authInterceptor])), AdminApi],
    children: [
      {
        path: 'login',
        title: 'Sign in · Admin',
        loadComponent: () => import('./login').then(m => m.Login)
      },
      {
        path: '',
        canActivate: [authGuard],
        loadComponent: () => import('./admin-shell').then(m => m.AdminShell),
        children: [
          { path: '', title: 'Articles · Admin', loadComponent: () => import('./article-list').then(m => m.ArticleList) },
          { path: 'articles/new', title: 'New article · Admin', loadComponent: () => import('./article-editor').then(m => m.ArticleEditor) },
          { path: 'articles/:id', title: 'Edit article · Admin', loadComponent: () => import('./article-editor').then(m => m.ArticleEditor) },
          { path: 'projects', title: 'Projects · Admin', loadComponent: () => import('./project-list').then(m => m.ProjectList) },
          { path: 'projects/new', title: 'New project · Admin', loadComponent: () => import('./project-editor').then(m => m.ProjectEditor) },
          { path: 'projects/:id', title: 'Edit project · Admin', loadComponent: () => import('./project-editor').then(m => m.ProjectEditor) },
          { path: 'jobs', title: 'Jobs · Admin', loadComponent: () => import('./jobs').then(m => m.Jobs) },
          { path: 'settings', title: 'Settings · Admin', loadComponent: () => import('./settings').then(m => m.Settings) }
        ]
      }
    ]
  }
];
