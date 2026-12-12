import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.routes.js';
import projectRoutes from './routes/project.routes.js';
import userRoutes from './routes/user.routes.js';
import apiKeyRoutes from './routes/apiKey.routes.js';
import dataRoutes from './routes/data.routes.js';
import chatRoutes from './routes/chat.routes.js';
import publicChatRoutes from './routes/publicChat.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';


const app = express();
const PORT = process.env.PORT || 3001;

// --- Middleware Setup ---
// Allow requests from your frontend development server
app.use(cors()); // Allow all origins for production deployment
app.use(express.json()); // To parse JSON request bodies

// --- Database Connections ---
// Keep the web server available so the landing page can load when the database
// is temporarily unavailable. Database-backed API requests still require MongoDB.
if (process.env.APP_MONGO_URI) {
  mongoose.connect(process.env.APP_MONGO_URI)
    .then(() => console.log('✅ Connected to Application Database (ai_platform_db).'))
    .catch(err => console.error('❌ Application DB Connection Error:', err));
} else {
  console.error('❌ APP_MONGO_URI is not configured; database-backed API requests will be unavailable.');
}

// Note: The RAG DB connection will be handled by LangChain's MongoDB loaders directly.

// --- Verify ChromaDB Connection ---
import { getCollection } from './utils/chromaClient.js';
import { getEmbeddings } from './custom-embeddings.js';

// Warmup: Pre-initialize connections to eliminate cold-start latency
Promise.resolve().then(() => Promise.all([
  Promise.resolve().then(() => getCollection()),
  Promise.resolve().then(() => getEmbeddings())
])).then(([collection]) => {
  console.log(`✅ Connected to ChromaDB Cloud (Collection: ${collection.name}).`);
  console.log('✅ Embeddings client warmed up.');
}).catch(err => {
  console.error('❌ AI services warmup failed; the landing page will remain available:', err);
});

// --- API Routes ---

app.get('/health', (_req, res) => res.status(200).send('ok'));

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/users', userRoutes);
app.use('/api/keys', apiKeyRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/v1/chat', publicChatRoutes);
app.use('/api/analytics', analyticsRoutes);

// --- Serve Static Frontend (Production) ---
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
console.log(`📂 Static files directory: ${frontendDistPath}`);

import fs from 'fs';
if (fs.existsSync(frontendDistPath)) {
  console.log('✅ Frontend dist directory found.');
  const files = fs.readdirSync(frontendDistPath);
  console.log(`📄 Found ${files.length} files in dist: ${files.slice(0, 5).join(', ')}...`);
} else {
  console.error('❌ Frontend dist directory NOT found!');
}

app.use(express.static(frontendDistPath));

// Handle React Client-Side Routing
app.get('*', (req, res) => {
  const indexPath = path.join(frontendDistPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Frontend build not found. Please build the frontend first.');
  }
});

// --- Start the Server ---
app.listen(PORT, () => console.log(`🚀 Server is listening on http://localhost:${PORT}`));