import React, { useState } from 'react';
import { Image as ImageIcon, Plus } from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { validateSafeExternalUrl } from '@/lib/securityGuards';
import type { GalleryPhoto } from '@/types';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, SkeletonBlock } from '@/components/ui/Primitives';

const CATEGORIES = [
  'All',
  'Academic Blocks',
  'Computer Labs',
  'Workshops',
  'Sports Grounds',
  'Tech Events',
] as const;

export const GalleryPage: React.FC = () => {
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activePhoto, setActivePhoto] = useState<GalleryPhoto | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState<GalleryPhoto['category']>('Academic Blocks');
  const [newUrl, setNewUrl] = useState('');
  const [newCaption, setNewCaption] = useState('');

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const photos = snapshot.galleryPhotos.filter(
    (p) => selectedCategory === 'All' || p.category === selectedCategory
  );

  const handleAddPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    const urlCheck = validateSafeExternalUrl(newUrl, { allowHttp: false });
    if (!urlCheck.ok || !urlCheck.normalizedUrl) {
      pushToast('Blocked Unsafe URL', urlCheck.reason ?? 'Only valid HTTPS public image URLs are allowed.', 'error');
      return;
    }
    campusService.mutate((draft) => {
      draft.galleryPhotos.unshift({
        id: `gal-${Date.now()}`,
        title: newTitle,
        category: newCat,
        imageUrl: urlCheck.normalizedUrl!,
        caption: newCaption || 'HIET Shahpur institutional campus showcase',
      });
    });
    pushToast('Photo Added', `${newTitle} published to gallery.`, 'success');
    setNewTitle('');
    setNewUrl('');
    setNewCaption('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="HIET Shahpur Campus Photo Gallery"
        subtitle="Academic wings, systems labs, mechanical workshops, athletic grounds & tech-fest highlights"
        badge="Feature 39"
      />

      {!isStudent && (
        <Card className="p-4">
          <form onSubmit={handleAddPhoto} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Title" required />
            <Select value={newCat} onChange={(e) => setNewCat(e.target.value as GalleryPhoto['category'])}>
              {CATEGORIES.slice(1).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </Select>
            <Input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="Image URL (https://...)" required />
            <Input value={newCaption} onChange={(e) => setNewCaption(e.target.value)} placeholder="Short caption" />
            <Button type="submit" variant="primary">
              <Plus className="w-4 h-4" /> Add Photo
            </Button>
          </form>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <Button
            key={cat}
            type="button"
            size="sm"
            variant={selectedCategory === cat ? 'primary' : 'outline'}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((photo) => (
          <Card
            key={photo.id}
            onClick={() => setActivePhoto(photo)}
            className="overflow-hidden cursor-pointer hover:border-[#0A192F] hover:shadow-md transition-all group"
          >
            <div className="aspect-video bg-[#0A192F] overflow-hidden relative flex items-center justify-center">
              {brokenIds[photo.id] ? (
                <div className="text-center text-white/80 p-4 space-y-1">
                  <ImageIcon className="w-7 h-7 mx-auto opacity-70" />
                  <p className="text-xs font-bold">{photo.title}</p>
                  <p className="text-[10px] opacity-70">Offline Preview Tile</p>
                </div>
              ) : (
                <img
                  src={photo.imageUrl}
                  alt={photo.title}
                  width={900}
                  height={506}
                  loading="lazy"
                  decoding="async"
                  onError={() => setBrokenIds((prev) => ({ ...prev, [photo.id]: true }))}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              )}
              <Badge tone="black" className="absolute top-2.5 left-2.5">
                {photo.category}
              </Badge>
            </div>
            <div className="p-4">
              <h3 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#0A192F]" /> {photo.title}
              </h3>
              <p className="text-xs text-[#475569] mt-1">{photo.caption}</p>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        isOpen={Boolean(activePhoto)}
        onClose={() => setActivePhoto(null)}
        title={activePhoto?.title ?? ''}
        subtitle={activePhoto?.category}
        maxWidthClass="max-w-3xl"
      >
        {activePhoto && (
          <div className="space-y-3">
            {!brokenIds[activePhoto.id] && (
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.title}
                width={900}
                height={506}
                decoding="async"
                className="w-full rounded-xl max-h-[60vh] object-cover"
              />
            )}
            <p className="text-xs text-[#475569]">{activePhoto.caption}</p>
          </div>
        )}
      </Modal>
    </div>
  );
};
