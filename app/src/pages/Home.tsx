import { useEffect } from 'react';
import { useAppStore } from '@/store';

export default function Home() {
  const { setCurrentPage } = useAppStore();
  useEffect(() => { setCurrentPage('video-studio'); }, [setCurrentPage]);
  return (
    <div className="flex items-center justify-center h-full" style={{ background: '#000000' }}>
      <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: '#FF6B35', borderTopColor: 'transparent' }} />
    </div>
  );
}
