import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { UPLOADS_DIR } from './modules/uploads/uploads.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { writeMobileLog } from './utils/mobileLogger.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use(cors({ origin: env.FRONTEND_URL.split(','), credentials: true }));
app.use('/api/v1/uploads', express.json({ limit: '8mb' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api/v1/customer', (req, res, next) => {
  if (req.path === '/debug-log') return next();
  const started = Date.now();
  res.on('finish', () => {
    if (res.statusCode >= 400 || req.path.startsWith('/payments') || req.path === '/orders') {
      writeMobileLog('API', res.statusCode >= 400 ? 'ERROR' : 'INFO', `${req.method} ${req.originalUrl}`, {
        status: res.statusCode,
        ms: Date.now() - started,
      });
    }
  });
  next();
});

app.use('/api/v1', routes);

app.use(notFoundHandler);
app.use(errorHandler);
