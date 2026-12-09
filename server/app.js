import express from 'express';
import { createCorsMiddleware } from './middleware/cors.js';
import authRoutes from './routes/auth.routes.js';
import healthRoutes from './routes/health.routes.js';
import reportRoutes from './routes/report.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(createCorsMiddleware());
app.use(express.json({ limit: '1mb' }));
app.use(healthRoutes);
app.use(authRoutes);
app.use(reportRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
