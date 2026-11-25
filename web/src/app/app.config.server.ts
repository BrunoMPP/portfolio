import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { ContentSource } from './core/content';
import { FileContentSource } from './core/file-content-source';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: ContentSource, useClass: FileContentSource }
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
