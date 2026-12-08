// Ponto de entrada serverless na Vercel: reaproveita o mesmo app Express do backend.
import { createApp } from '../backend/src/app.js';

export default createApp();
