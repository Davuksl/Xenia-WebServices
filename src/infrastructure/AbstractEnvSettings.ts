import { Injectable } from '@nestjs/common';

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const infoPath = join(__dirname, '..', 'build-info.json');
const build: { commit?: string; builtAt?: string } = existsSync(infoPath)
  ? JSON.parse(readFileSync(infoPath, 'utf8'))
  : {};

@Injectable()
export default abstract class AbstractEnvSettings<T> {
  protected getFullConfig() {
    return {
      presentation: {
        port: parseInt(process.env.API_PORT),
      },
      persistence: {
        mongoURI: process.env.MONGO_URI ? process.env.MONGO_URI : '',
        swagger_API: process.env.SWAGGER_API
          ? process.env.SWAGGER_API
          : 'false',
        SSL: process.env.SSL ? process.env.SSL : 'false',
        NGINX: process.env.NGINX || 'false',
        NGINX_SOCKET:
          process.env.NGINX_SOCKET ?? process.env.HEROKU_NGINX ?? 'false',
        XSTORAGE: process.env.XSTORAGE || 'false',
        HEROKU_RELEASE_CREATED_AT:
          process.env.HEROKU_RELEASE_CREATED_AT || build.builtAt,
        HEROKU_BUILD_COMMIT:
          process.env.RENDER_GIT_COMMIT || process.env.HEROKU_BUILD_COMMIT || build.commit,
        START_TIME: new Date().toISOString(),
      },
    };
  }

  public abstract get(): T;
}
