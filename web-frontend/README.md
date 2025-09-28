# Share Photo Web Frontend

React + Vite + TypeScript frontend for the cross-platform media sharing system.

## Features

### 🚀 Core Functionality

- **Drag & Drop Upload**: Modern file upload with progress tracking
- **Infinite Scroll Grid**: Virtualized media grid for performance
- **Bulk Operations**: Select multiple files for download/delete
- **Real-time Preview**: Image and video thumbnails with hover play
- **Cross-Platform Sync**: Device identification and type tracking

### 🎨 Modern UI/UX

- **Responsive Design**: Works on desktop, tablet, and mobile
- **Tailwind CSS**: Utility-first styling with consistent design
- **Loading States**: Progress indicators and skeleton loading
- **Error Handling**: User-friendly error messages and recovery

### ⚡ Performance Features

- **Virtual Scrolling**: Handles thousands of media items efficiently
- **Lazy Loading**: Images load only when visible
- **Optimistic Updates**: Immediate UI feedback
- **Memory Management**: Efficient chunk-based file transfers

## Tech Stack

- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and builds
- **State Management**: Zustand for lightweight, scalable state
- **Styling**: Tailwind CSS with custom component design
- **Icons**: Lucide React for consistent iconography
- **File Uploads**: React Dropzone for drag & drop functionality
- **Virtual Scrolling**: React Window for performance
- **HTTP Client**: Axios with upload progress tracking

## Development Setup

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
cd web-frontend
npm install
```

### Environment Setup

Create `.env` file:

```env
VITE_API_URL=https://your-ngrok-url-or-localhost:3000
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Preview Build

```bash
npm run preview
```

## Architecture Overview

### Component Structure

```
src/
├── components/
│   ├── MediaUploader.tsx    # Drag & drop file upload
│   └── MediaGrid.tsx        # Virtualized media grid
├── services/
│   └── api.ts              # HTTP client and API calls
├── store/
│   └── mediaStore.ts       # Zustand state management
├── types/
│   └── media.ts            # TypeScript type definitions
├── App.tsx                 # Main application component
└── main.tsx               # Application entry point
```

### State Management (Zustand)

The app uses Zustand for global state management with the following stores:

**MediaStore**:

- Media items list with pagination
- Upload progress tracking
- Selection state for bulk operations
- Error handling and loading states
- Filter and search functionality

### API Integration

The frontend communicates with the NestJS backend via:

- **REST API**: Standard CRUD operations
- **File Upload**: Multipart form data with progress
- **Streaming Downloads**: Blob-based file downloads

## Key Features Implementation

### 1. File Upload with Progress

```typescript
// Drag & drop with progress tracking
const { uploadMedia, uploadProgress } = useMediaStore();

const onDrop = useCallback(
  (files: File[]) => {
    files.forEach((file) => {
      uploadMedia(file, {
        deviceId,
        deviceType,
        onProgress: (progress) => {
          // Real-time progress updates
        },
      });
    });
  },
  [uploadMedia]
);
```

### 2. Virtual Scrolling Grid

```typescript
// High-performance grid for thousands of items
import { FixedSizeGrid as Grid } from 'react-window';

<Grid
  columnCount={itemsPerRow}
  columnWidth={columnWidth}
  height={height}
  rowCount={rowCount}
  rowHeight={itemHeight}
  overscanRowCount={2} // Performance optimization
>
  {renderMediaItem}
</Grid>
```

### 3. Bulk Operations

```typescript
// Multi-select with bulk actions
const { selectedItems, toggleSelectItem } = useMediaStore();

// Download all selected files
const handleBulkDownload = async () => {
  for (const id of selectedIds) {
    await downloadFile(id);
  }
};
```

### 4. Device Identification

```typescript
// Generate unique device ID for cross-platform sync
const deviceId =
  localStorage.getItem("deviceId") ||
  `web-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
```

## API Endpoints Used

### Media Operations

- `POST /api/media/upload` - Upload new media files
- `GET /api/media` - Get paginated media list
- `GET /api/media/:id` - Download specific media file
- `DELETE /api/media/:id` - Delete media file

### Health Check

- `GET /health` - Server health status

## Configuration

### Vite Configuration

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
```

### Tailwind Configuration

Custom color palette and responsive breakpoints configured for the media sharing use case.

## Performance Considerations

### Virtual Scrolling

- Renders only visible items in the grid
- Handles 10,000+ media items smoothly
- Memory efficient with automatic cleanup

### Image Optimization

- Lazy loading with intersection observer
- Responsive image sizing
- WebP support detection

### Upload Optimization

- Chunked file uploads for large files
- Progress tracking with cancellation
- Queue management for multiple uploads

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

Modern browsers with ES2020 support required for optimal performance.

## Deployment

### Static Hosting

The built frontend can be deployed to any static hosting service:

- Vercel
- Netlify
- AWS S3 + CloudFront
- GitHub Pages

### Build Output

```bash
npm run build
# Generates dist/ folder with optimized assets
```

### Environment Variables

Set `VITE_API_URL` to your production API endpoint before building.

## Mobile Responsiveness

The application is fully responsive with:

- Touch-friendly interface
- Mobile-optimized grid layouts
- Gesture support for selection
- Progressive Web App capabilities (can be added)

## Future Enhancements

- **PWA Support**: Service worker for offline capability
- **WebRTC**: Direct peer-to-peer file transfer
- **Image Editing**: Basic crop/rotate functionality
- **Folder Organization**: Nested folder structure
- **Search & Filters**: Advanced media search
- **Share Links**: Temporary sharing URLs
