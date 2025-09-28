import React, { useEffect } from 'react';
import { useMediaStore } from '../store/mediaStore';
import MediaItem from './MediaItem';

const MediaGrid: React.FC = () => {
  const { mediaItems, isLoading, error, fetchMedia, deleteMedia } = useMediaStore();

  useEffect(() => {
    fetchMedia({ page: 1, limit: 20 });
  }, [fetchMedia]);

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="text-red-500 text-lg mb-2">⚠️ Error</div>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => fetchMedia({ page: 1, limit: 20 })}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (isLoading && mediaItems.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Loading media...</p>
        </div>
      </div>
    );
  }

  if (mediaItems.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="text-gray-400 text-6xl mb-4">📁</div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Media Found</h3>
          <p className="text-gray-500 mb-4">Upload your first photo or video to get started</p>
          <button
            onClick={() => fetchMedia({ page: 1, limit: 20 })}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-4 flex justify-between items-center">
        <h2 className="text-xl font-semibold text-gray-800">
          Media Gallery ({mediaItems.length} items)
        </h2>
        <div className="flex items-center gap-2">
          {isLoading && (
            <div className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full"></div>
          )}
          <button
            onClick={() => fetchMedia({ page: 1, limit: 20 })}
            className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded transition-colors"
          >
            🔄 Refresh
          </button>
        </div>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {mediaItems.map((media) => (
          <MediaItem
            key={media.id}
            media={media}
            onDelete={() => deleteMedia(media.id)}
          />
        ))}
      </div>
      
      {mediaItems.length > 0 && (
        <div className="mt-6 text-center">
          <button
            onClick={() => {
              const currentPage = Math.ceil(mediaItems.length / 20) + 1;
              fetchMedia({ page: currentPage, limit: 20 });
            }}
            disabled={isLoading}
            className="px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
    </div>
  );
};

export default MediaGrid;