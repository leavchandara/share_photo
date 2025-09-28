// server.js
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const uuid = require('uuid');
const express = require('express');
const cors = require('cors');

// Load proto file
const packageDefinition = protoLoader.loadSync('./media_service.proto', {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const mediaProto = grpc.loadPackageDefinition(packageDefinition).MediaService;

// Initialize SQLite database
const db = new sqlite3.Database('./media.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
    initDatabase();
  }
});

function initDatabase() {
  db.run(`
    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      mimetype TEXT NOT NULL,
      size INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
}

// Ensure uploads directory exists
const uploadsDir = './uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// gRPC Service Implementation
const uploadMedia = (call, callback) => {
  let mediaInfo = null;
  let fileId = uuid.v4();
  let filePath = null;
  let writeStream = null;

  call.on('data', (chunk) => {
    if (chunk.info) {
      mediaInfo = chunk.info;
      const fileExtension = path.extname(mediaInfo.filename);
      const filename = `${fileId}${fileExtension}`;
      filePath = path.join(uploadsDir, filename);
      writeStream = fs.createWriteStream(filePath);
    } else if (chunk.chunk && writeStream) {
      writeStream.write(chunk.chunk);
    }
  });

  call.on('end', () => {
    if (writeStream) {
      writeStream.end();
      
      // Save to database
      db.run(
        `INSERT INTO media (id, filename, original_filename, mimetype, size, file_path, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          fileId,
          path.basename(filePath),
          mediaInfo.filename,
          mediaInfo.mimetype,
          mediaInfo.size,
          filePath,
          Date.now()
        ],
        function(err) {
          if (err) {
            callback(err);
          } else {
            callback(null, {
              id: fileId,
              filename: mediaInfo.filename,
              url: `/api/media/${fileId}`,
              success: true,
              message: 'Upload successful'
            });
          }
        }
      );
    }
  });

  call.on('error', (error) => {
    console.error('Upload error:', error);
    callback(error);
  });
};

const getMediaList = (call, callback) => {
  const { offset = 0, limit = 20 } = call.request;
  
  // Get total count
  db.get('SELECT COUNT(*) as total FROM media', (err, countRow) => {
    if (err) {
      return callback(err);
    }

    // Get media items
    db.all(
      `SELECT id, filename, original_filename, mimetype, size, created_at
       FROM media 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [limit, offset],
      (err, rows) => {
        if (err) {
          return callback(err);
        }

        const items = rows.map(row => ({
          id: row.id,
          filename: row.original_filename,
          mimetype: row.mimetype,
          size: row.size,
          url: `/api/media/${row.id}`,
          created_at: row.created_at
        }));

        callback(null, {
          items,
          total: countRow.total
        });
      }
    );
  });
};

const getMediaFile = (call) => {
  const { id } = call.request;
  
  db.get('SELECT * FROM media WHERE id = ?', [id], (err, row) => {
    if (err || !row) {
      call.emit('error', new Error('Media not found'));
      return;
    }

    const readStream = fs.createReadStream(row.file_path);
    const chunkSize = 64 * 1024; // 64KB chunks

    readStream.on('data', (chunk) => {
      call.write({ chunk });
    });

    readStream.on('end', () => {
      call.end();
    });

    readStream.on('error', (error) => {
      call.emit('error', error);
    });
  });
};

// Start gRPC Server
const server = new grpc.Server();
server.addService(mediaProto.MediaUploadService.service, {
  uploadMedia,
  getMediaList,
  getMediaFile
});

server.bindAsync('0.0.0.0:50051', grpc.ServerCredentials.createInsecure(), (err, port) => {
  if (err) {
    console.error('Failed to bind server:', err);
    return;
  }
  server.start();
  console.log(`gRPC server started on port ${port}`);
});

// HTTP Server for serving files
const app = express();
app.use(cors());

app.get('/api/media/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM media WHERE id = ?', [id], (err, row) => {
    if (err || !row) {
      return res.status(404).json({ error: 'Media not found' });
    }

    res.setHeader('Content-Type', row.mimetype);
    res.setHeader('Content-Length', row.size);
    
    const readStream = fs.createReadStream(row.file_path);
    readStream.pipe(res);
  });
});

app.listen(3001, () => {
  console.log('HTTP server started on port 3001');
});
