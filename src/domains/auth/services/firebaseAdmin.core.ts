import {
  getApps,
  initializeApp,
  cert,
  type App,
  type Credential,
  type ServiceAccount,
} from 'firebase-admin/app';

export interface FirebaseAdminInitDeps {
  getAppsFn?: () => App[];
  initializeAppFn?: (options: { credential?: Credential }) => App;
  certFn?: (account: string | ServiceAccount) => Credential;
  logger?: Pick<Console, 'log' | 'warn' | 'error'>;
}

export function initFirebaseAdminApp(
  env: NodeJS.ProcessEnv = process.env,
  deps: FirebaseAdminInitDeps = {},
): App {
  const getAppsFn = deps.getAppsFn ?? getApps;
  const initializeAppFn = deps.initializeAppFn ?? initializeApp;
  const certFn = deps.certFn ?? cert;
  const logger = deps.logger ?? console;

  const existing = getAppsFn();
  if (existing.length > 0) {
    return existing[0]!;
  }

  const serviceAccountKey = env.FIREBASE_SERVICE_ACCOUNT_KEY;

  if (serviceAccountKey && serviceAccountKey.length > 2) {
    try {
      const serviceAccount = JSON.parse(serviceAccountKey);
      return initializeAppFn({
        credential: certFn(serviceAccount),
      });
    } catch (e) {
      logger.warn(
        'Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY, falling back to individual variables.',
        e,
      );
      const rawPrivateKey = env.FIREBASE_PRIVATE_KEY || '';
      const privateKey = rawPrivateKey
        .trim()
        .replace(/^"/, '')
        .replace(/"$/, '')
        .replace(/\\n/g, '\n');

      const projectId = env.FIREBASE_PROJECT_ID?.replace(/"/g, '');
      const clientEmail = env.FIREBASE_CLIENT_EMAIL?.replace(/"/g, '');

      logger.log(`[FirebaseAdmin] PID: ${projectId} | KeyLen: ${privateKey.length}`);
      logger.log(
        `[FirebaseAdmin] System Time: ${new Date().toLocaleString('pt-BR')} (Year: ${new Date().getFullYear()})`,
      );

      const initialized = initializeAppFn({
        credential: certFn({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
      logger.log(`✅ [FirebaseAdmin] Initialized Project: ${projectId}`);
      return initialized;
    }
  }

  const rawPrivateKey = env.FIREBASE_PRIVATE_KEY || '';
  const privateKey = rawPrivateKey.trim().replace(/^"/, '').replace(/"$/, '').replace(/\\n/g, '\n');

  const projectId = env.FIREBASE_PROJECT_ID?.replace(/"/g, '');
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.replace(/"/g, '');

  logger.log(`[FirebaseAdmin] PID: ${projectId} | KeyLen: ${privateKey.length}`);

  if (!privateKey) {
    logger.error('FIREBASE_PRIVATE_KEY is missing!');
  }

  const initialized = initializeAppFn({
    credential: certFn({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
  logger.log(`✅ [FirebaseAdmin] Initialized with individual variables for project: ${projectId}`);
  return initialized;
}
