# Presentation Viewer

A standalone web application to view, download, and manage presentations stored in MongoDB.

## Features

- 📊 View all presentations with metadata
- ⬇️ Download presentations as .pptx files
- 🗑️ Delete presentations
- 🔍 Search by filename
- 📈 Statistics dashboard (total count, total size)
- 🎨 Beautiful, responsive UI

## Quick Start

### 1. Install Dependencies

```bash
cd presentation-viewer
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and update with your MongoDB connection:

```bash
cp .env.example .env
```

Edit `.env`:
```
MONGODB_URI=your-mongodb-connection-string
PORT=4000
```

### 3. Start the Server

```bash
npm start
```

Or use auto-reload during development:
```bash
npm run dev
```

### 4. Open in Browser

Navigate to: **http://localhost:4000**

## Project Structure

```
presentation-viewer/
├── server.js              # Express backend
├── package.json           # Dependencies
├── .env                   # Environment variables (create this)
├── .env.example          # Environment template
├── public/               # Frontend files
│   ├── index.html        # Main HTML
│   ├── styles.css        # Styling
│   └── app.js            # Frontend logic
└── README.md
```

## API Endpoints

- `GET /api/presentations` - List all presentations (metadata only)
- `GET /api/presentations/:id` - Get specific presentation with file data
- `GET /api/presentations/:id/download` - Download presentation file
- `DELETE /api/presentations/:id` - Delete a presentation

## Important Notes

⚠️ **This is a standalone project** - It's separate from the main frontend and backend and should not be deployed to production.

🔒 **Security**: This viewer has no authentication. Only run it locally or add authentication before exposing to the internet.

📦 **Storage**: Presentations are stored in the same MongoDB database as the main backend (`preza` database, `presentations` collection).

## Development

The viewer runs on a different port (4000) than the main backend (3000) to avoid conflicts.

You can run both simultaneously:
- Main backend: `http://localhost:3000`
- Presentation viewer: `http://localhost:4000`

## Troubleshooting

**Cannot connect to MongoDB**
- Verify your `MONGODB_URI` in `.env`
- Check that your MongoDB cluster allows connections from your IP
- Ensure the connection string includes the database name

**No presentations showing**
- Generate at least one presentation using the Chrome extension
- Check that the main backend successfully uploaded presentations
- Verify you're connected to the correct database

**Port already in use**
- Change `PORT=4000` in `.env` to another port
- Or stop the process using port 4000

## License

MIT
