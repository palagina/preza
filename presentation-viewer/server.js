import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// MongoDB connection
const mongoClient = new MongoClient(process.env.MONGODB_URI);
let presentationsCollection;

async function connectMongo() {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    presentationsCollection = db.collection('presentations');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

connectMongo();

// Middleware
app.use(cors());
app.use(express.json());
// Serve static files from the /public directory, regardless of CWD
app.use(express.static(path.join(__dirname, 'public')));

// Optional Basic Auth protection (for private deployments)
const viewerUser = process.env.VIEWER_USER;
const viewerPass = process.env.VIEWER_PASS;

if (viewerUser && viewerPass) {
  app.use((req, res, next) => {
    const authHeader = req.headers['authorization'] || '';
    const [scheme, encoded] = authHeader.split(' ');

    if (scheme !== 'Basic' || !encoded) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Preza Viewer"');
      return res.status(401).send('Authentication required');
    }

    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const [user, pass] = decoded.split(':');

    if (user === viewerUser && pass === viewerPass) {
      return next();
    }

    res.setHeader('WWW-Authenticate', 'Basic realm="Preza Viewer"');
    return res.status(401).send('Invalid credentials');
  });
}

// API: Get all presentations (metadata only)
app.get('/api/presentations', async (req, res) => {
  try {
    const presentations = await presentationsCollection
      .find({})
      .project({ 
        fileName: 1, 
        fileSize: 1, 
        themeId: 1, 
        slideCount: 1, 
        createdAt: 1,
        installationId: 1,
        inputText: 1,
        attachedFiles: 1,
        documentFiles: 1,
        imageFiles: 1,
        userHappy: 1,
        reportText: 1
      })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    
    res.json({ success: true, presentations });
  } catch (error) {
    console.error('Error fetching presentations:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Get specific presentation (with file data)
app.get('/api/presentations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    res.json({ success: true, presentation });
  } catch (error) {
    console.error('Error fetching presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Download presentation as file
app.get('/api/presentations/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    // Decode base64 to binary
    const buffer = Buffer.from(presentation.fileData, 'base64');
    
    // Aggressive filename sanitization to prevent header errors
    // Replace problematic Unicode characters (fancy quotes, etc.)
    const sanitizedFileName = (presentation.fileName || 'presentation.pptx')
      .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '') // Remove fancy quotes (", ", „, ‟, ″, ‶)
      .replace(/[\u2018\u2019\u201A\u201B]/g, '') // Remove fancy single quotes (', ', ‚, ‛)
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/[<>:"|?*\\\/]/g, '_') // Replace unsafe filesystem chars
      .replace(/["'`]/g, '') // Remove all regular quote characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .substring(0, 200) || 'presentation.pptx'; // Fallback if empty after sanitization
    
    // Properly encode for RFC 5987 (UTF-8 encoding in headers)
    const encodedFileName = encodeURIComponent(sanitizedFileName)
      .replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    
    // Set headers for file download (use only filename* for UTF-8 support)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodedFileName}`);
    res.setHeader('Content-Length', buffer.length);
    
    res.send(buffer);
  } catch (error) {
    console.error('Error downloading presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Delete presentation
app.delete('/api/presentations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await presentationsCollection.deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    res.json({ success: true, message: 'Presentation deleted' });
  } catch (error) {
    console.error('Error deleting presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Closing MongoDB connection...');
  await mongoClient.close();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`\n🚀 Presentation Viewer running on http://localhost:${PORT}`);
  console.log(`📊 Open in browser: http://localhost:${PORT}\n`);
});
